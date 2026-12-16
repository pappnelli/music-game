import { selectSongs, type RankRule, type Song } from "./store/gameSlice";

/** Both ends on the 0–100 scale of `popularityScore`. */
export type PopularityRange = { min: number; max: number };

export interface SongPickRules {
  selectedGenres: string[];
  yearStart: number;
  yearEnd: number;
  songsPerYear: number | null;
  rank?: RankRule | null;
  songsPerArtist?: number | null;
  songsPerAlbum?: number | null;
  popularity?: PopularityRange | null;
}

/** Deezer's rank runs from 0 to a million; players see it as 0–100. */
export const popularityScore = (value: number) => Math.min(100, Math.round(value / 10_000));

const plain = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** "Queen & David Bowie" and "Queen feat. X" count against Queen. */
const leadArtist = (artist: string) => plain(artist.split(/\s*(?:,|;|\s(?:feat\.?|ft\.?|featuring)\s|\s&\s)\s*/i)[0]) || plain(artist);

/** A range that covers everything is no filter; a narrower one also leaves out the songs nobody measured. */
export function withinPopularity<T extends Song>(songs: T[], range: PopularityRange | null | undefined): T[] {
  if (!range || (range.min <= 0 && range.max >= 100) || !songs.some(song => song.popularity !== undefined)) return songs;
  return songs.filter(song => song.popularity !== undefined
    && popularityScore(song.popularity) >= range.min && popularityScore(song.popularity) <= range.max);
}

/** Keeps the first songs of each artist and album, so shuffle first for a random choice. */
export function capRepeats<T extends Song>(songs: T[], perArtist: number | null | undefined, perAlbum: number | null | undefined): T[] {
  if (!perArtist && !perAlbum) return songs;
  const artists = new Map<string, number>(), albums = new Map<string, number>();
  return songs.filter(song => {
    const artist = leadArtist(song.artist);
    const album = song.album && plain(song.album) ? artist + "|" + plain(song.album) : null;
    if (perArtist && (artists.get(artist) ?? 0) >= perArtist) return false;
    if (perAlbum && album && (albums.get(album) ?? 0) >= perAlbum) return false;
    artists.set(artist, (artists.get(artist) ?? 0) + 1);
    if (album) albums.set(album, (albums.get(album) ?? 0) + 1);
    return true;
  });
}

/** `selectSongs` with the setup's popularity range in front and the artist and album limits before the per-year cap. */
export function pickSongs<T extends Song>(songs: T[], rules: SongPickRules): T[] {
  const pool = withinPopularity(songs, rules.popularity);
  if (!rules.songsPerArtist && !rules.songsPerAlbum) return selectSongs(pool, rules) as T[];
  const capped = capRepeats(selectSongs(pool, { ...rules, songsPerYear: null }) as T[], rules.songsPerArtist, rules.songsPerAlbum);
  // A ranked list is already cut; ranking it again would let lower places move up.
  if (rules.rank && pool.some(song => song.popularity !== undefined)) return capped;
  return selectSongs(capped, rules) as T[];
}
