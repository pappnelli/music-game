import { Song } from "./store/gameSlice";
import { msg } from "@/lib/i18n/core";
import { reviewImport, type ImportRow } from "./deckImport";
import { playerApi } from "./playerClient";

/** The songs of the player's Spotify playlists: the catalog's recording (and its checked year) where
 * there is one, otherwise the track itself with its album's release year. */
export async function loadSpotifyLists(ids: string[]): Promise<Song[]> {
  if (!ids.length) return [];
  const [{ rows }, catalog] = await Promise.all([
    playerApi<{ rows: ImportRow[] }>("decks/spotify", { action: "tracks", ids }),
    loadSongs(),
  ]);
  return songsFromSpotifyRows(rows, catalog);
}

export function songsFromSpotifyRows(rows: ImportRow[], catalog: Song[]): Song[] {
  const found = new Map<string, Song>();
  for (const { row, song } of reviewImport(rows, catalog, {})) {
    const year = Number(row.year);
    const picked = song ? { ...song, spotifyId: row.spotifyId ?? song.spotifyId }
      : row.spotifyId && year >= 1900 ? { id: "spotify:" + row.spotifyId, title: row.title, artist: row.artist, year, genres: [], spotifyId: row.spotifyId }
      : null;
    if (!picked || !(picked.spotifyId || picked.audioSrc) || found.has(picked.id)) continue;
    found.set(picked.id, { ...picked, genres: picked.genres.length ? picked.genres : ["Spotify"] });
  }
  return [...found.values()];
}

interface RawExcelRow {
  year?: string | number;
  genres?: string | number;
  artist?: string | number;
  title?: string | number;
  spotify_url?: string | number;
}

function parseExcelRows(rawRows: RawExcelRow[]): Song[] {
  return rawRows
    .filter(
      (row): row is RawExcelRow & { year: unknown; artist: unknown; title: unknown } =>
        row.year !== undefined && row.artist !== undefined && row.title !== undefined
    )
    .map((row, index) => {
      // Műfajok feldolgozása vessző mentén (pl. "Pop,Rock" -> ["Pop", "Rock"]).
      // Display casing intact — mirrors scripts/seed.ts so custom decks match
      // the same genre strings the DB-backed catalog uses.
      let parsedGenres: string[] = ["Pop"];
      if (row.genres) {
        parsedGenres = String(row.genres)
          .split(",")
          .map((g) => g.trim())
          .filter((g) => g.length > 0);
      }

      // Egyedi ID generálása az évszámból és az indexből
      const currentYear = Number(row.year);
      const generatedId = `${currentYear}-${String(index + 1).padStart(4, "0")}`;

      return {
        id: generatedId,
        title: String(row.title).trim(),
        artist: String(row.artist).trim(),
        year: currentYear,
        genres: parsedGenres.length > 0 ? parsedGenres : ["Pop"],
        spotifyId: row.spotify_url ? String(row.spotify_url).trim() : undefined,
      };
    });
}

/** The catalog everyone plays from: songs that are only on a personal list have no genre. */
export const loadCatalog = async () => (await loadSongs()).filter(song => song.genres.length);

/**
 * Betölti a dalokat a játék számára.
 * - Paraméter nélkül: a szerver oldali adatbázisból kéri le a katalógust (/api/songs).
 * - File paraméterrel: egyedi, kliens oldalon feltöltött Excel deck-et dolgoz fel.
 */
export async function loadSongs(file?: File): Promise<Song[]> {
  try {
    if (file) {
      const XLSX = await import("xlsx");
      const arrayBuffer = await file.arrayBuffer();
      const data = new Uint8Array(arrayBuffer);
      const workbook = XLSX.read(data, { type: "array" });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json<RawExcelRow>(worksheet, { raw: true });
      return parseExcelRows(rawRows);
    }

    const response = await fetch("/api/songs", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(msg("Nem sikerült betölteni a daltárat az adatbázisból."));
    }
    return (await response.json()) as Song[];
  } catch (error) {
    console.error("Hiba történt a dalok beolvasása közben:", error);
    throw error;
  }
}
