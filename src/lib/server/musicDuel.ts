import { and, desc, eq, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Transaction } from "@/db";
import { decks, duelRuns, duels, friendPairs, players, versions } from "@/db/schema";
import { withPopularity } from "@/lib/popularity";
import { duelScoring, type DuelRound, type DuelSnapshot, type DuelSummary, type DuelView } from "@/lib/duelTypes";
import { freshRecordings } from "@/lib/gameResults";
import { advanceSolo, guessSolo, startSolo } from "@/lib/soloGame";
import { shuffleSongs, type Song } from "@/lib/store/gameSlice";
import { describePosition } from "@/lib/timelinePosition";
import { recordings } from "./deckAccess";
import { friendPair, isFriendOf, sendNotice } from "./friends";
import { PlayerError } from "./playerRequest";
import { msg } from "@/lib/i18n/core";
import type { Locale, Translate } from "@/lib/i18n/core";

export const duelId = z.uuid();
export const duelAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("options"), deck: duelId, opponent: duelId }),
  z.object({ action: z.literal("create"), deck: duelId, opponent: duelId, version: z.number().int().positive(), length: z.number().int().min(1).max(500) }),
  z.object({ action: z.literal("guess"), id: duelId, round: z.number().int().min(0).max(499), position: z.number().int().min(0).max(502) }),
  z.object({ action: z.literal("submit"), id: duelId }),
  z.object({ action: z.literal("rematch"), id: duelId }),
]);

function unavailable(): never {
  throw new PlayerError(404, msg("A párbaj vagy a lista nem érhető el."));
}

function playback(song: Pick<Song, "audioSrc" | "spotifyId">) {
  if (song.audioSrc) return { src: song.audioSrc };
  const track = song.spotifyId?.match(/^(?:https:\/\/open\.spotify\.com\/track\/)?([a-zA-Z0-9]{22})(?:\?.*)?$/)?.[1];
  return track ? { spotify: `https://open.spotify.com/track/${track}` } : undefined;
}

async function challengeDeck(tx: Transaction, id: string, player: string, opponent: string) {
  const [deck] = await tx.select().from(decks).where(eq(decks.id, id)).for("share");
  if (!deck?.friendsShared || (deck.owner !== player && deck.owner !== opponent)
    || !(await friendPair(tx, player, opponent))?.accepted) unavailable();
  return deck;
}

/** The duel can play it: an own clip, or Spotify where that is switched on. */
function playable(song: Pick<Song, "audioSrc" | "spotifyId">) {
  return !!(song.audioSrc || (process.env.ENABLE_SOLO_SPOTIFY_CATALOG === "true" && playback(song)));
}

/** The starting years of the timeline: the whole decades around everything the list can play. */
function anchorsFor(songs: { year: number }[]) {
  const years = songs.map(song => song.year);
  return [Math.floor((Math.min(...years) - 1) / 10) * 10, Math.ceil((Math.max(...years) + 1) / 10) * 10];
}

async function openDuel(tx: Transaction, player: string, opponent: string, values: { deck: string; version: number; snapshot: DuelSnapshot }) {
  const [duel] = await tx.insert(duels).values({ sender: player, recipient: opponent, ...values }).returning({ id: duels.id });
  await tx.insert(duelRuns).values([{ duel: duel.id, player }, { duel: duel.id, player: opponent }]);
  const [recipient] = await tx.select({ email: players.email, wanted: players.mailDuels, locale: players.locale }).from(players)
    .where(eq(players.id, opponent));
  const [sender] = await tx.select({ name: players.name }).from(players).where(eq(players.id, player));
  const delivery = recipient.wanted ? { to: recipient.email, sender: sender.name, id: duel.id, locale: recipient.locale } : undefined;
  return { duel, delivery, recipient: opponent };
}

export async function prepareDuel(tx: Transaction, player: string,
  input: Extract<z.infer<typeof duelAction>, { action: "create" | "options" }>) {
  const deck = await challengeDeck(tx, input.deck, player, input.opponent);
  const [revision] = await tx.select().from(versions).where(and(eq(versions.deck, deck.id), eq(versions.version, deck.version)));
  const songs = (await recordings(tx, revision.content.entries)).filter(playable);
  if (input.action === "options") return { version: deck.version, available: songs.length };
  if (input.version !== deck.version) throw new PlayerError(409, msg("A lista frissült. Válaszd ki újra a hosszt."));
  if (input.length > songs.length) throw new PlayerError(400, msg("Ennyi lejátszható dal nincs a listában."));

  const anchors = anchorsFor(songs);
  const memories = new Map(revision.content.entries.map(entry => [entry.id, entry.memory]));
  const snapshot: DuelSnapshot = {
    name: revision.content.name, anchors, scoring: duelScoring,
    songs: shuffleSongs(songs).slice(0, input.length).map(({ id, title, artist, year, audioSrc, spotifyId, yearNote }) =>
      ({ id, title, artist, year, audioSrc, spotifyId, yearNote, memory: memories.get(id) })),
  };
  return openDuel(tx, player, input.opponent, { deck: deck.id, version: deck.version, snapshot });
}

/** The same songs again, shuffled, against the same friend. Whoever asks second gets the duel the first one opened. */
export async function rematchDuel(tx: Transaction, player: string, id: string) {
  const { duel, opponent, available } = await participant(tx, id, player);
  if (!available) unavailable();
  await tx.select({ id: duels.id }).from(duels).where(eq(duels.id, id)).for("update");
  // While one side is still guessing, a rematch would give the answers away.
  const runs = await tx.select({ result: duelRuns.result }).from(duelRuns).where(eq(duelRuns.duel, id));
  if (runs.length !== 2 || !runs.every(run => run.result)) throw new PlayerError(409, msg("Visszavágót akkor kérhettek, ha mindketten befejeztétek a párbajt."));
  const [existing] = await tx.select({ id: duels.id }).from(duels).where(sql`${duels.snapshot} ->> 'rematchOf' = ${id}`);
  if (existing) return { duel: existing, delivery: undefined, recipient: undefined };
  // The same songs, but as the catalog has them now: a correction approved since then counts.
  const [revision] = await tx.select().from(versions).where(and(eq(versions.deck, duel.deck), eq(versions.version, duel.version)));
  const catalog = await recordings(tx, revision.content.entries);
  const songs = freshRecordings(duel.snapshot.songs.map(song => ({ ...song, genres: [] as string[] })), catalog)
    .map(({ id, title, artist, year, audioSrc, spotifyId, yearNote, memory }) =>
      ({ id, title, artist, year, audioSrc, spotifyId, yearNote, memory }));
  return openDuel(tx, player, opponent, { deck: duel.deck, version: duel.version,
    snapshot: { ...duel.snapshot, rematchOf: id, anchors: anchorsFor([...catalog.filter(playable), ...songs]),
      songs: shuffleSongs(songs.map(song => ({ ...song, genres: [] }))) } });
}

export async function notifyDuel({ to, sender, id, locale }: { to: string; sender: string; id: string; locale: Locale }) {
  await sendNotice(to, locale, {
    subject: msg("Music Game · Új zenepárbaj"), message: msg("{0} kihívott egy zenepárbajra."),
    params: { "0": sender }, path: "/zeneparbaj?id=" + id, failure: "The duel notification e-mail failed.",
  });
}

const opponentColumn = (player: string) => sql<string>`case when ${duels.sender} = ${player} then ${duels.recipient} else ${duels.sender} end`;

export async function listDuels(tx: Transaction, player: string): Promise<DuelSummary[]> {
  const rows = await tx.select({
    id: duels.id, sent: eq(duels.sender, player).mapWith(Boolean), result: duelRuns.result,
    name: sql<string>`${duels.snapshot} ->> 'name'`, length: sql<number>`jsonb_array_length(${duels.snapshot} -> 'songs')`,
    played: sql<number>`cardinality(${duelRuns.positions})`, opponent: players.name,
    available: and(eq(decks.friendsShared, true), sql`${friendPairs.first} is not null`)!.mapWith(Boolean),
  }).from(duelRuns).innerJoin(duels, eq(duels.id, duelRuns.duel))
    .innerJoin(decks, eq(decks.id, duels.deck)).innerJoin(players, eq(players.id, opponentColumn(player)))
    .leftJoin(friendPairs, isFriendOf(player, players.id))
    .where(and(eq(duelRuns.player, player), or(eq(decks.friendsShared, true), sql`${duelRuns.result} is not null`)))
    .orderBy(desc(duels.createdAt), desc(duels.id));
  return rows.flatMap<DuelSummary>(({ id, result, name, length, sent, played, opponent, available }) => {
    if (available) return [{ id, result, challenge: { name, length, sent, played, opponent } }];
    return result ? [{ id, result }] : [];
  });
}

export function replay(snapshot: DuelSnapshot, positions: number[], say: Translate = msg) {
  let game = startSolo(snapshot.songs.map(song => ({ ...song, genres: [] })), snapshot.anchors);
  const tips = [];
  for (const position of positions) {
    const label = describePosition(position, game.timeline, say);
    game = guessSolo(game, position);
    tips.push({ label, position, correct: game.guesses.at(-1)!.correct });
    game = advanceSolo(game);
  }
  return { tips, game };
}

async function participant(tx: Transaction, id: string, player: string, write = false) {
  const [duel] = await tx.select().from(duels).where(and(eq(duels.id, id), or(eq(duels.sender, player), eq(duels.recipient, player))));
  if (!duel) unavailable();
  const opponent = duel.sender === player ? duel.recipient : duel.sender;
  const [deck] = await tx.select({ shared: decks.friendsShared }).from(decks).where(eq(decks.id, duel.deck)).for("share");
  const available = !!deck?.shared && !!(await friendPair(tx, player, opponent))?.accepted;
  const [mine] = await tx.select().from(duelRuns).where(and(eq(duelRuns.duel, id), eq(duelRuns.player, player)))
    .for(write ? "update" : "share");
  if (!mine || (!available && !mine.result)) unavailable();
  return { duel, mine, opponent, available };
}

export async function viewDuel(tx: Transaction, player: string, id: string, say: Translate = msg): Promise<DuelView> {
  const { duel, mine, opponent, available } = await participant(tx, id, player);
  if (!available) return { id, result: mine.result };
  const [other] = await tx.select({ name: players.name }).from(players).where(eq(players.id, opponent));
  const { snapshot } = duel;
  const { game, tips } = replay(snapshot, mine.positions, say);
  const [theirRun] = mine.result
    ? await tx.select({ result: duelRuns.result, positions: duelRuns.positions }).from(duelRuns)
      .where(and(eq(duelRuns.duel, id), eq(duelRuns.player, opponent), sql`${duelRuns.result} is not null`))
    : [];
  const theirTips = theirRun ? replay(snapshot, theirRun.positions, say).tips : [];
  const rounds: DuelRound[] = tips.map((tip, index) => {
    const { id: song, title, artist, year, yearNote, memory, spotifyId, audioSrc } = snapshot.songs[index];
    return { song: withPopularity({ id: song, title, artist, year, yearNote, memory, spotifyId, clip: !!audioSrc }),
      mine: tip, theirs: theirTips[index] };
  });
  return {
    id, result: mine.result,
    challenge: { name: snapshot.name, opponent: other.name, sent: duel.sender === player,
      length: snapshot.songs.length, played: mine.positions.length },
    game: {
      version: duel.version, anchors: snapshot.anchors, scoring: snapshot.scoring,
      timeline: game.timeline.map(card => card.year), rounds,
      audio: game.remaining[0] && playback(game.remaining[0]),
      opponentResult: theirRun?.result ?? undefined,
    },
  };
}

export async function playDuel(tx: Transaction, player: string,
  input: Extract<z.infer<typeof duelAction>, { action: "guess" | "submit" }>) {
  const { duel, mine, available } = await participant(tx, input.id, player, true);
  if (input.action === "submit" && mine.result) return mine.result;
  if (!available) unavailable();
  const { snapshot } = duel;
  const length = snapshot.songs.length;
  const filter = and(eq(duelRuns.duel, input.id), eq(duelRuns.player, player));
  if (input.action === "guess") {
    if (input.round < mine.positions.length && mine.positions[input.round] === input.position) return { ok: true };
    if (input.round !== mine.positions.length || input.round >= length || mine.result)
      throw new PlayerError(409, msg("Ez a kör már megváltozott. Frissítsd a párbajt."));
    const { game } = replay(snapshot, mine.positions);
    if (input.position > game.timeline.length) throw new PlayerError(400, msg("Ez a hely nem található az idővonalon."));
    await tx.update(duelRuns).set({ positions: [...mine.positions, input.position] }).where(filter);
    return { ok: true };
  }
  if (mine.positions.length !== length) throw new PlayerError(409, msg("Az eredmény mentéséhez minden dalra tippelj."));
  const { tips } = replay(snapshot, mine.positions);
  const score = tips.reduce((sum, tip) => sum + (tip.correct ? snapshot.scoring.correct : snapshot.scoring.incorrect), 0);
  const result = { score, length, finishedAt: new Date().toISOString() };
  await tx.update(duelRuns).set({ result }).where(filter);
  return result;
}
