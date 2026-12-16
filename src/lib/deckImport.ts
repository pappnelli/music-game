import type { Song } from "./store/gameSlice";
import { playlistMax } from "./playerTypes";
import { msg } from "@/lib/i18n/core";
import { spotifyTrackId } from "./spotifyLinks";

export interface ImportRow {
  artist: string;
  title: string;
  year: string;
  /** The Spotify track the row came from: the surest way to find it in the catalog. */
  spotifyId?: string;
  /** The year is only a hint (the album's year, not the recording's), so it must not rule out a single match. */
  approx?: boolean;
}

export interface ImportMatch {
  row: ImportRow;
  candidates: Song[];
  song?: Song;
  issue?: "missing-year" | "year-mismatch" | "ambiguous" | "unmatched" | "duplicate" | "unplayable";
}

function normalize(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function key(artist: string, title: string) {
  return `${normalize(artist)}|${normalize(title)}`;
}

export function hasAudio(song: Song) {
  return !!song.audioSrc || !!song.spotifyId?.match(/^(?:https:\/\/open\.spotify\.com\/track\/)?[a-zA-Z0-9]{22}(?:\?.*)?$/);
}

export function reviewImport(rows: ImportRow[], catalog: Song[], selections: Record<number, string>): ImportMatch[] {
  const index = new Map<string, Song[]>();
  const songsById = new Map(catalog.map((song) => [song.id, song]));
  const bySpotify = new Map<string, Song>();
  const seen = new Set<string>();
  for (const song of catalog) {
    const id = spotifyTrackId(song.spotifyId);
    if (id && !bySpotify.has(id)) bySpotify.set(id, song);
    const name = key(song.artist, song.title);
    const group = index.get(name);
    if (group) group.push(song);
    else index.set(name, [song]);
  }

  return rows.map((row, rowIndex) => {
    const exact = row.spotifyId ? bySpotify.get(row.spotifyId) : undefined;
    const candidates = exact ? [exact] : index.get(key(row.artist, row.title)) ?? [];
    const chosen = songsById.get(selections[rowIndex]);
    const year = Number(row.year);
    const matchingYear = candidates.filter((song) => song.year === year);
    const song = chosen ?? exact ?? (matchingYear.length === 1 ? matchingYear[0]
      : row.approx && candidates.length === 1 ? candidates[0] : undefined);
    if (!song) {
      if (!candidates.length) return { row, candidates, issue: "unmatched" };
      if (!year && candidates.length === 1) return { row, candidates, issue: "missing-year" };
      if (year && matchingYear.length === 0) return { row, candidates, issue: "year-mismatch" };
      return { row, candidates, issue: "ambiguous" };
    }
    if (seen.has(song.id)) return { row, candidates, song, issue: "duplicate" };
    seen.add(song.id);
    return { row, candidates, song, issue: hasAudio(song) ? undefined : "unplayable" };
  });
}

export function parsePastedSongs(text: string): ImportRow[] {
  return text.split(/\r?\n/).filter((line) => line.trim()).slice(0, playlistMax).map((line) => {
    const [artist = "", title = "", year = ""] = line.split(/\t|\s+[–—-]\s+/);
    return { artist: artist.trim(), title: title.trim(), year: year.trim() };
  });
}

export async function readSongImport(file: File): Promise<ImportRow[]> {
  if (file.size > 2_000_000) throw new Error(msg("A fájl legfeljebb 2 MB lehet."));
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", sheetRows: playlistMax + 2 });
  const worksheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!worksheet) throw new Error(msg("A fájlban nincs munkalap."));
  const [headers = [], ...rows] = XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, blankrows: false });
  const columns = headers.map((header) => normalize(String(header)));
  const artist = columns.findIndex((name) => ["artist", "eloado"].includes(name));
  const title = columns.findIndex((name) => ["title", "cim"].includes(name));
  const year = columns.findIndex((name) => ["year", "ev", "evszam"].includes(name));
  const link = columns.findIndex((name) => name.startsWith("spotify") || ["link", "url", "uri"].includes(name));
  if (artist === -1 || title === -1) throw new Error(msg("A táblázat első sorában szerepeljen az előadó és a cím oszlopneve."));
  if (rows.length > playlistMax) throw new Error(msg("Egyszerre legfeljebb 5000 dal importálható."));
  return rows.map((row) => ({
    artist: String(row[artist] ?? "").trim(),
    title: String(row[title] ?? "").trim(),
    year: String(row[year] ?? "").trim(),
    ...(link === -1 ? {} : { spotifyId: spotifyTrackId(String(row[link] ?? "")) ?? undefined }),
  }));
}
