import data from "./popularity.json";

const scores: Record<string, number> = data;

/** Recordings are matched by name, so the numbers survive a reseeded database. */
export const popularityKey = (song: { artist: string; title: string }) =>
  `${song.artist.trim()}|${song.title.trim()}`.normalize("NFC").toLowerCase();

/** Adds what `npm run enrich:popularity` measured. Server side only: the table is large. */
export function withPopularity<T extends { artist: string; title: string }>(song: T): T & { popularity?: number } {
  const popularity = scores[popularityKey(song)];
  return popularity === undefined ? song : { ...song, popularity };
}
