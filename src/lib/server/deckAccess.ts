import { and, eq, inArray } from "drizzle-orm";
import type { NextRequest } from "next/server";
import type { Transaction } from "@/db";
import { decks, deckMembers, versions, players, songs, launches } from "@/db/schema";
import { deckRights } from "@/lib/deckRights";
import { hasAudio } from "@/lib/deckImport";
import { publicGenres } from "@/lib/genreLabels";
import { withPopularity } from "@/lib/popularity";
import type { DeckContent } from "@/lib/playerTypes";
import { warmupDeck } from "@/lib/warmupDeck";
import type { SoloSong } from "@/lib/soloGame";
import { friendPair, friendsEnabled, isBlocked } from "./friends";
import { digest, deviceCookie, invitePrefix, missing, playerSession } from "./playerRequest";

export async function accessibleDeck(tx: Transaction, request: NextRequest, id: string, player: string | null, token?: string) {
  const [deck] = await tx.select().from(decks).where(eq(decks.id, id)).for("update");
  if (!deck) missing();
  const invite = token ?? request.cookies.get(invitePrefix + id)?.value;
  const owner = player === deck.owner;
  const pair = player && !owner && friendsEnabled() ? await friendPair(tx, player, deck.owner) : undefined;
  if (isBlocked(pair)) missing();
  const friend = !!(deck.friendsShared && pair?.accepted);
  const [member] = player && !owner ? await tx.select({ role: deckMembers.role }).from(deckMembers)
    .where(and(eq(deckMembers.deck, id), eq(deckMembers.player, player))) : [];
  const role = member?.role ?? null;
  const viaInvite = !owner && !friend && !role && !!invite && digest(invite) === deck.invite;
  const rights = deckRights({ owner, role, friend, viaInvite, copyable: deck.copyable });
  if (!rights) missing();
  const [revision] = await tx.select().from(versions).where(and(eq(versions.deck, id), eq(versions.version, deck.version)));
  return { deck, owner, rights, viaInvite, content: revision.content };
}
export async function recordings(tx: Transaction, entries: DeckContent["entries"]) {
  const ids = entries.map(entry => entry.id);
  const dbIds = ids.filter(id => !warmupDeck.some(song => song.id === id));
  const rows = dbIds.length ? await tx.select().from(songs).where(inArray(songs.id, dbIds)) : [];
  const catalog = new Map<string, SoloSong>(warmupDeck.map(song => [song.id, song]));
  for (const row of rows) catalog.set(row.id, withPopularity({ ...row, genres: publicGenres(row.genres), album: row.album ?? undefined, spotifyId: row.spotifyId ?? undefined }));
  return ids.flatMap(id => { const song = catalog.get(id); return song && hasAudio(song) ? [song] : []; });
}
export async function viewDeck(tx: Transaction, access: Awaited<ReturnType<typeof accessibleDeck>>) {
  const { deck, owner, rights, content } = access;
  const [creator] = await tx.select({ name: players.name }).from(players).where(eq(players.id, deck.owner));
  return { id: deck.id, version: deck.version, name: content.name, description: content.description, label: content.label,
    creator: creator.name, owner, editable: rights.edit, canCopy: rights.copy, copyable: deck.copyable, shared: !!deck.invite, friendsShared: deck.friendsShared && friendsEnabled(),
    entries: rights.edit ? content.entries : undefined, songs: await recordings(tx, content.entries) };
}
export async function createDeck(tx: Transaction, owner: string, content: DeckContent) {
  const [deck] = await tx.insert(decks).values({ owner }).returning();
  await tx.insert(versions).values({ deck: deck.id, version: 1, content });
  return { id: deck.id, version: 1 };
}
export async function accessibleLaunch(tx: Transaction, request: NextRequest, id: string, player: string | null) {
  const [run] = await tx.select().from(launches).where(eq(launches.id, id));
  const device = request.cookies.get(deviceCookie)?.value;
  if (!run || !device || digest(device) !== run.device) missing();
  const { deck } = await accessibleDeck(tx, request, run.deck, player);
  if (run.session && (!player || (await playerSession(tx, request))?.id !== run.session)) missing();
  if (run.invite && run.invite !== deck.invite) missing();
  return run;
}
