import { and, asc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { deckMembers, decks, launches, players, versions } from "@/db/schema";
import { normalizeHandle } from "@/lib/handle";
import { friendPair, isBlocked } from "@/lib/server/friends";
import { limit } from "@/lib/server/playerAuth";
import { pickSongs } from "@/lib/deckFilters";
import { deckSchema, presetSchema, type PartyPreset } from "@/lib/playerTypes";
import { accessibleDeck, accessibleLaunch, createDeck, recordings, viewDeck } from "@/lib/server/deckAccess";
import { friendsEnabled } from "@/lib/server/friends";
import { cookieOptions, deviceCookie, digest, identity, invitePrefix, missing, playerRequest, PlayerError, reply, requirePlayer, playerSession, secret } from "@/lib/server/playerRequest";
import gameReducer, { shuffleSongs, startGame } from "@/lib/store/gameSlice";
import { sameDeck } from "@/lib/gameResults";
import { startSolo, type SoloSong } from "@/lib/soloGame";
import { msg } from "@/lib/i18n/core";

export function POST(request: NextRequest) {
  return playerRequest(request, async () => {
    const body = await request.json();
    return db.transaction(async tx => {
      const player = await identity(tx, request);
      async function beginRun(version: number, invite: string | null, mode: "party" | "solo", rules: PartyPreset, catalog: SoloSong[], ordered: SoloSong[], deckId: string) {
        const device = request.cookies.get(deviceCookie)?.value || secret();
        const [run] = await tx.insert(launches).values({ deck: deckId, version,
          device: digest(device), session: player ? (await playerSession(tx, request))?.id ?? null : null,
          invite: invite, mode, rules, songIds: ordered.map(s => s.id) }).returning({ id: launches.id });
        const launch = { id: run.id, deck: deckId, version };
        const years = ordered.map(song => song.year);
        const game = mode === "solo" ? startSolo(ordered, [Math.round((Math.min(...years) + Math.max(...years)) / 2)])
          : gameReducer(undefined, startGame({ ...rules, selectedGenres: rules.genre, genres: [...new Set(catalog.flatMap(s => s.genres))],
            songs: ordered, catalog, teams: rules.teams.map(t => ({ ...t, cards: [], timeline: [], tokens: rules.startingTokens })) }));
        const progress = { ...game, launch };
        await tx.update(launches).set({ progress }).where(eq(launches.id, run.id));
        const res = reply(progress);
        res.cookies.set(deviceCookie, device, cookieOptions());
        return res;
      }
      if (body.action === "create") {
        const owner = requirePlayer(player);
        const content = deckSchema.parse(body.content);
        if ((await recordings(tx, content.entries)).length !== content.entries.length)
          throw new PlayerError(400, msg("A dallistában nem elérhető felvétel van."));
        return reply(await createDeck(tx, owner, content));
      }
      const id = z.string().uuid().parse(body.id);
      if (body.action === "rematch") {
        const previous = await accessibleLaunch(tx, request, id, player);
        const finished = previous.progress as { status?: string; finished?: boolean };
        if (previous.mode === "party" ? finished.status !== "finished" : !finished.finished)
          throw new PlayerError(409, msg("A visszavágóhoz fejezd be a játékot."));
        const [revision] = await tx.select().from(versions)
          .where(and(eq(versions.deck, previous.deck), eq(versions.version, previous.version)));
        const catalog = await recordings(tx, revision.content.entries);
        const available = previous.mode !== "solo" || process.env.ENABLE_SOLO_SPOTIFY_CATALOG === "true"
          ? catalog : catalog.filter(song => song.audioSrc);
        let ordered;
        try { ordered = shuffleSongs(sameDeck(previous.songIds, available)); }
        catch { throw new PlayerError(409, msg("A visszavágó egyik felvétele már nem érhető el.")); }
        const mode = z.enum(["party", "solo"]).parse(previous.mode);
        const rules = presetSchema.parse(previous.rules);
        return beginRun(previous.version, previous.invite, mode, rules, catalog, ordered, previous.deck);
      }
      if (["resume", "progress", "reveal"].includes(body.action)) {
        const run = await accessibleLaunch(tx, request, id, player);
        if (body.action === "resume") return reply({ progress: run.progress });
        if (body.action === "progress") {
          if (body.progress?.launch?.id !== run.id || JSON.stringify(body.progress).length > 4_000_000)
            throw new PlayerError(400, msg("Érvénytelen játékmentés."));
          await tx.update(launches).set({ progress: body.progress }).where(eq(launches.id, id));
          return reply({ ok: true });
        }
        const progress = run.progress as { showSolution?: boolean; currentSong?: { id: string }; revealed?: boolean; guesses?: { song: { id: string } }[] };
        const revealedSong = run.mode === "party" ? progress.showSolution && progress.currentSong?.id
          : progress.revealed && progress.guesses?.at(-1)?.song.id;
        if (revealedSong !== body.song || !run.songIds.includes(body.song)) missing();
        const [revision] = await tx.select().from(versions).where(and(eq(versions.deck, run.deck), eq(versions.version, run.version)));
        return reply({ memory: revision.content.entries.find(e => e.id === body.song)?.memory ?? "" });
      }
      const token = body.action === "join" ? z.string().regex(/^[a-f0-9]{64}$/).parse(body.token) : undefined;
      const access = await accessibleDeck(tx, request, id, player, token);
      const { deck, content, owner } = access;
      switch (body.action) {
        case "join":
        case "view": {
          if (token && digest(token) !== deck.invite) missing();
          const res = reply(await viewDeck(tx, access));
          if (token) res.cookies.set(invitePrefix + id, token, cookieOptions());
          return res;
        }
        case "save": {
          if (!access.rights.edit) missing();
          if (body.version !== deck.version) throw new PlayerError(409, msg("A lista közben megváltozott. Töltsd újra szerkesztés előtt."));
          const next = deckSchema.parse(body.content);
          if ((await recordings(tx, next.entries)).length !== next.entries.length) throw new PlayerError(400, msg("Van már nem elérhető dal."));
          const version = deck.version + 1;
          await tx.insert(versions).values({ deck: id, version, content: next });
          await tx.update(decks).set({ version }).where(eq(decks.id, id));
          return reply({ id, version });
        }
        case "append": {
          if (!access.rights.edit) missing();
          const have = new Set(content.entries.map(entry => entry.id));
          const added = [...new Set(z.array(z.string().min(1).max(128)).min(1).parse(body.songs))].filter(song => !have.has(song));
          if (!added.length) return reply({ id, version: deck.version, added: 0 });
          const next = deckSchema.parse({ ...content, entries: [...content.entries, ...added.map(song => ({ id: song, memory: "" }))] });
          if ((await recordings(tx, next.entries.slice(content.entries.length))).length !== added.length)
            throw new PlayerError(400, msg("A dallistában nem elérhető felvétel van."));
          const version = deck.version + 1;
          await tx.insert(versions).values({ deck: id, version, content: next });
          await tx.update(decks).set({ version }).where(eq(decks.id, id));
          return reply({ id, version, added: added.length });
        }
        case "members": {
          if (!access.rights.manage) missing();
          const members = await tx.select({ player: deckMembers.player, role: deckMembers.role, name: players.name, handle: players.handle })
            .from(deckMembers).innerJoin(players, eq(players.id, deckMembers.player))
            .where(eq(deckMembers.deck, id)).orderBy(asc(players.name));
          return reply({ members });
        }
        case "setMember": {
          if (!access.rights.manage) missing();
          const role = z.enum(["view", "edit"]).parse(body.role);
          const handle = normalizeHandle(z.string().max(64).parse(body.handle));
          await limit("deck-members:" + deck.owner, 60);
          const [target] = await tx.select({ id: players.id }).from(players).where(eq(players.handle, handle));
          if (target?.id === deck.owner) throw new PlayerError(400, msg("Ez a te listád, magaddal nem kell megosztanod."));
          // A player who blocked the owner (or the other way round) looks like one who does not exist.
          if (!target || isBlocked(await friendPair(tx, deck.owner, target.id)))
            throw new PlayerError(404, msg("Nincs ilyen azonosítójú játékos."), "handle");
          await tx.insert(deckMembers).values({ deck: id, player: target.id, role })
            .onConflictDoUpdate({ target: [deckMembers.deck, deckMembers.player], set: { role } });
          return reply({ ok: true });
        }
        case "removeMember": {
          const target = z.string().uuid().parse(body.player);
          // The owner removes anyone; a member can only leave.
          if (!access.rights.manage && target !== player) missing();
          await tx.delete(deckMembers).where(and(eq(deckMembers.deck, id), eq(deckMembers.player, target)));
          return reply({ ok: true });
        }
        case "share":
        case "revoke": {
          if (!owner) missing();
          const invite = body.action === "share" ? secret() : null;
          await tx.update(decks).set({ invite: invite ? digest(invite) : null }).where(eq(decks.id, id));
          return reply({ token: invite });
        }
        case "allowCopy":
          if (!owner) missing();
          await tx.update(decks).set({ copyable: z.boolean().parse(body.allowed) }).where(eq(decks.id, id));
          return reply({ ok: true });
        case "shareFriends":
          if (!owner || !friendsEnabled()) missing();
          await tx.update(decks).set({ friendsShared: z.boolean().parse(body.allowed) }).where(eq(decks.id, id));
          return reply({ ok: true });
        case "copy":
          if (!access.rights.copy) missing();
          return reply(await createDeck(tx, requirePlayer(player), content));
        case "start": {
          if (body.version !== deck.version) throw new PlayerError(409, msg("Új listaverzió érhető el. Frissítsd a beállításokat."));
          const mode = z.enum(["party", "solo"]).parse(body.mode);
          const rules = presetSchema.parse(body.rules);
          const catalog = await recordings(tx, content.entries);
          const playable = catalog.filter(song => mode !== "solo" || song.audioSrc || process.env.ENABLE_SOLO_SPOTIFY_CATALOG === "true");
          // Popularity and the repeat limits are party settings.
          const party = mode === "party" ? {} : { rank: null, popularity: null, songsPerArtist: null, songsPerAlbum: null };
          const ordered = pickSongs(shuffleSongs(playable), { ...rules, ...party, selectedGenres: rules.genre }) as SoloSong[];
          if (!ordered.length || (mode === "party" && (rules.teams.length < 2 || ordered.length < rules.teams.length * 2
            || !rules.genre.length || new Set(rules.teams.map(t => t.name.toLowerCase())).size !== rules.teams.length)))
            throw new PlayerError(400, msg("Ellenőrizd a csapatokat, vagy bővítsd a dalszűrőket."));
          return beginRun(deck.version, access.viaInvite ? deck.invite : null, mode, rules, catalog, ordered, id);
        }
        default: throw new PlayerError(400, msg("Ismeretlen művelet."));
      }
    });
  });
}
