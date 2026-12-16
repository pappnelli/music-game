import { msg, type Translate } from "@/lib/i18n/core";
const CURRENT_YEAR = new Date().getFullYear();

export interface SongInput {
  title?: unknown;
  artist?: unknown;
  year?: unknown;
  genres?: unknown;
  album?: unknown;
  spotifyId?: unknown;
}

export interface ValidatedSong {
  title: string;
  artist: string;
  year: number;
  genres: string[];
  album: string | null;
  spotifyId: string | null;
}

/** Shared validation for the /api/backstage/songs create + update routes. Returns a typed,
 * trimmed payload alongside any human-readable problems to report back to the editor UI. */
export function validateSongInput(body: SongInput, say: Translate = msg, { allowNoGenres = false } = {}): { errors: string[]; fields: Record<string, string>; value: ValidatedSong } {
  const fields: Record<string, string> = {};

  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) fields.title = say(msg("A dalcím kötelező."));

  const artist = typeof body.artist === "string" ? body.artist.trim() : "";
  if (!artist) fields.artist = say(msg("Az előadó kötelező."));

  const year = typeof body.year === "number" ? Math.trunc(body.year) : NaN;
  if (!Number.isFinite(year) || year < 1900 || year > CURRENT_YEAR + 1) {
    fields.year = say(msg("Az évszám 1900 és {0} közötti szám legyen."), { "0": CURRENT_YEAR + 1 });
  }

  const genres = Array.isArray(body.genres) ? body.genres.filter((g): g is string => typeof g === "string" && g.trim().length > 0) : [];
  if (genres.length === 0 && !allowNoGenres) fields.genres = say(msg("Válassz legalább egy műfajt."));

  const album = typeof body.album === "string" && body.album.trim() ? body.album.trim() : null;
  const spotifyId = typeof body.spotifyId === "string" && body.spotifyId.trim() ? body.spotifyId.trim() : null;
  if (spotifyId && !/^(?:https:\/\/open\.spotify\.com\/(?:intl-[a-z]+\/)?track\/)?[a-zA-Z0-9]{22}(?:\?.*)?$/.test(spotifyId)) {
    fields.spotifyId = say(msg("Ez nem Spotify-dalazonosító: 22 betű és szám, vagy a dal teljes linkje."));
  }

  return { errors: Object.values(fields), fields, value: { title, artist, year, genres, album, spotifyId } };
}
