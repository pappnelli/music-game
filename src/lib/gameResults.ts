import type { GameState, Song } from "./store/gameSlice";
import { msg, type Translate } from "@/lib/i18n/core";

export function describeScore(hits: number, rounds?: number, say: Translate = msg) {
  const count = rounds === undefined ? say(msg("{0} találat"), { "0": hits }) : say(msg("{0} találat / {1} kör"), { "0": hits, "1": rounds });
  return rounds !== undefined && rounds >= 10 ? `${count} · ${Math.round(hits / rounds * 100)}%` : count;
}

/** Final standings of a shared-screen game, as stored in the host's history. */
export function teamResults(game: Pick<GameState, "teams" | "winnerIds" | "hitsByTeam" | "roundsByTeam">) {
  return game.teams.map(team => ({
    name: team.name, cards: team.cards.length, winner: game.winnerIds.includes(team.id),
    // Saves from before round counting have no per-team totals.
    hits: game.roundsByTeam && (game.hitsByTeam?.[team.id] ?? 0),
    rounds: game.roundsByTeam && (game.roundsByTeam[team.id] ?? 0),
  }));
}

/** Where a rematch finds its recordings: the catalog, plus the songs of Spotify playlists, which only the finished party knows. */
export function rematchPool(game: Pick<GameState, "catalog" | "songs" | "usedSongs">, catalog: Song[]): Song[] {
  const known = new Set(catalog.map(song => song.id));
  const own = [...game.usedSongs, ...game.songs, ...game.catalog]
    .filter(song => song.id.startsWith("spotify:") && !known.has(song.id) && (known.add(song.id), true))
    // Without what the finished party wrote on its copies.
    .map(song => ({ ...song, origin: undefined }));
  return [...catalog, ...own];
}

/**
 * A finished game's own copies with what the catalog says about them now, so a rematch deals the
 * corrections made in the meantime. What the catalog does not know stays as it was. With
 * `ownRecording` the copy keeps its track: a Spotify playlist chose it.
 */
export function freshRecordings<T extends Song>(own: T[], catalog: Song[], ownRecording = false): T[] {
  const recordings = new Map(catalog.map(song => [song.id, song]));
  return own.map(song => {
    const now = recordings.get(song.id);
    if (!now) return song;
    return { ...song, ...now, genres: song.genres,
      spotifyId: (ownRecording ? song.spotifyId : now.spotifyId) ?? song.spotifyId };
  });
}

export function sameDeck<T extends Song>(ids: string[], catalog: T[]): T[] {
  const recordings = new Map(catalog.map(song => [song.id, song]));
  return ids.map(id => {
    const song = recordings.get(id);
    if (!song) throw new Error(msg("A visszavágó egyik felvétele már nem érhető el."));
    return song;
  });
}
