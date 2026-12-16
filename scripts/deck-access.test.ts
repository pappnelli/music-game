import assert from "node:assert/strict";
import test from "node:test";
import type { NextRequest } from "next/server";
import type { Transaction } from "@/db";
import { deckMembers, decks, versions } from "../src/db/schema";
import { accessibleDeck } from "../src/lib/server/deckAccess";
import { digest, invitePrefix, PlayerError } from "../src/lib/server/playerRequest";
import { deckRights, type DeckRole } from "../src/lib/deckRights";
import { capRepeats, pickSongs, withinPopularity } from "../src/lib/deckFilters";
import { songsFromSpotifyRows } from "../src/lib/songLoader";
import type { Song } from "../src/lib/store/gameSlice";

process.env.ENABLE_FRIENDS = "false";

const id = "00000000-0000-4000-8000-000000000001";
const owner = "owner", invite = "a".repeat(64);
const content = { name: "Teszt", description: "", label: "primary", entries: [] };

/** Answers the three reads `accessibleDeck` makes: the deck, the caller's membership, the current version. */
function resolve(player: string | null, options: { role?: DeckRole; cookie?: string; copyable?: boolean } = {}) {
  const tables = new Map<unknown, unknown[]>([
    [decks, [{ id, owner, version: 1, invite: digest(invite), copyable: options.copyable ?? false, friendsShared: false }]],
    [deckMembers, options.role ? [{ role: options.role }] : []],
    [versions, [{ content }]],
  ]);
  const tx = { select: () => ({ from: (table: unknown) => ({ where: () => {
    const rows = Promise.resolve(tables.get(table));
    return Object.assign(rows, { for: () => rows });
  } }) }) } as unknown as Transaction;
  const request = { cookies: { get: (name: string) => options.cookie && name === invitePrefix + id ? { value: options.cookie } : undefined } } as unknown as NextRequest;
  return accessibleDeck(tx, request, id, player);
}
const hidden = (promise: Promise<unknown>) => assert.rejects(promise, (error: unknown) => error instanceof PlayerError && error.status === 404);

test("a list does not exist for a stranger or a signed-out visitor", async () => {
  await hidden(resolve(null));
  await hidden(resolve("stranger"));
  await hidden(resolve("stranger", { cookie: "b".repeat(64) }));
});

test("the owner can edit, copy and manage sharing", async () => {
  assert.deepEqual((await resolve(owner)).rights, { edit: true, copy: true, manage: true });
});

test("a viewer can read and copy, but not edit or manage", async () => {
  assert.deepEqual((await resolve("friend", { role: "view" })).rights, { edit: false, copy: true, manage: false });
});

test("a co-editor can edit and copy, but cannot manage other people's access", async () => {
  assert.deepEqual((await resolve("friend", { role: "edit" })).rights, { edit: true, copy: true, manage: false });
});

test("revoking the membership takes the access away at once", async () => {
  await resolve("friend", { role: "edit" });
  await hidden(resolve("friend"));
});

test("an invite link never grants editing, and copies only if the owner allows them", async () => {
  assert.deepEqual((await resolve(null, { cookie: invite })).rights, { edit: false, copy: false, manage: false });
  assert.deepEqual((await resolve("guest", { cookie: invite, copyable: true })).rights, { edit: false, copy: true, manage: false });
});

test("friend sharing is read-only", () => {
  assert.deepEqual(deckRights({ owner: false, role: null, friend: true, viaInvite: false, copyable: false }), { edit: false, copy: false, manage: false });
});

const song = (id: string, artist: string, album?: string, popularity?: number, year = 2000): Song =>
  ({ id, title: id, artist, album, popularity, year, genres: ["Pop"] });
const rules = { selectedGenres: ["Pop"], yearStart: 1900, yearEnd: 2030, songsPerYear: null };
const ids = (songs: Song[]) => songs.map(s => s.id);

test("artist and album limits keep the first songs, counting featured artists with the lead", () => {
  const songs = [song("a", "Queen", "Opera"), song("b", "Queen feat. X", "Opera"), song("c", "QUEEN", "Jazz"), song("d", "ABBA", "Arrival")];
  assert.deepEqual(ids(capRepeats(songs, 2, null)), ["a", "b", "d"]);
  assert.deepEqual(ids(capRepeats(songs, null, 1)), ["a", "c", "d"]);
  assert.deepEqual(ids(capRepeats([song("a", "Queen"), song("b", "Queen")], null, 1)), ["a", "b"]);
});

test("the per-year cap applies to what the repeat limits left", () => {
  const songs = [song("a", "Queen"), song("b", "Queen", undefined, undefined, 2001), song("c", "ABBA", undefined, undefined, 2001)];
  assert.deepEqual(ids(pickSongs(songs, { ...rules, songsPerYear: 1, songsPerArtist: 1 })), ["a", "c"]);
});

test("a popularity range leaves out songs outside it and songs without data; the full range is no filter", () => {
  const songs = [song("hit", "A", undefined, 900_000), song("deep", "B", undefined, 100_000), song("unknown", "C")];
  assert.deepEqual(ids(withinPopularity(songs, { min: 60, max: 100 })), ["hit"]);
  assert.deepEqual(ids(withinPopularity(songs, { min: 0, max: 30 })), ["deep"]);
  assert.equal(withinPopularity(songs, null), songs);
  assert.equal(withinPopularity(songs, { min: 0, max: 100 }), songs);
});

test("Spotify playlists merge into one deck, with the catalog's year where it knows the track", () => {
  const known = "4uLU6hMCjMI75M1A2tKUQC", fresh = "7qiZfU4dY1lWllzX7mPBI3";
  const catalog = [{ ...song("cat", "Queen", undefined, undefined, 1975), title: "Bohemian Rhapsody", spotifyId: known }];
  const rows = [
    { artist: "Queen", title: "Bohemian Rhapsody", year: "2011", spotifyId: known, approx: true },
    { artist: "Queen", title: "Bohemian Rhapsody", year: "2011", spotifyId: known, approx: true },
    { artist: "New", title: "Song", year: "2024", spotifyId: fresh, approx: true },
  ];
  const songs = songsFromSpotifyRows(rows, catalog);
  assert.deepEqual(songs.map(s => [s.id, s.year]), [["cat", 1975], ["spotify:" + fresh, 2024]]);
  assert.deepEqual(songs[1].genres, ["Spotify"]);
});
