import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Transaction } from "@/db";
import { playerSpotify } from "@/db/schema";
import { msg } from "@/lib/i18n/core";
import type { ImportRow } from "@/lib/deckImport";
import { playlistMax } from "@/lib/playerTypes";
import type { SpotifyRef } from "@/lib/spotifyLinks";
import { PlayerError } from "./playerRequest";

function key() {
  const secret = process.env.PLAYER_AUTH_SECRET;
  if (!secret) throw new PlayerError(503, msg("A játékprofil még nincs beállítva."));
  return createHash("sha256").update("spotify-link:" + secret).digest();
}
export function seal(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map(part => part.toString("base64url")).join(".");
}
export function unseal(value: string) {
  try {
    const [iv, tag, body] = value.split(".").map(part => Buffer.from(part, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", key(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export type SpotifyToken = { accessToken: string; expiresIn: number; refreshToken: string; scope: string };
/** `gone`: Spotify no longer honours the refresh token (access revoked); anything else is a passing failure. */
export class SpotifyGone extends Error {}

export async function refreshSpotify(refreshToken: string): Promise<SpotifyToken> {
  let response: Response;
  try {
    response = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${Buffer.from(`${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`).toString("base64")}` },
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new PlayerError(503, msg("A Spotify most nem érhető el. Próbáld újra."));
  }
  const value = await response.json().catch(() => ({}));
  if (response.status === 400 && value.error === "invalid_grant") throw new SpotifyGone();
  if (!response.ok || !value.access_token) throw new PlayerError(503, msg("A Spotify most nem érhető el. Próbáld újra."));
  return { accessToken: value.access_token, expiresIn: Number(value.expires_in) || 3600,
    refreshToken: value.refresh_token ?? refreshToken, scope: value.scope ?? "" };
}

/** An access token from the profile's stored link, or null if there is no link (or Spotify dropped it, which removes it). */
export async function linkedAccess(tx: Transaction, player: string) {
  const [link] = await tx.select().from(playerSpotify).where(eq(playerSpotify.player, player)).for("update");
  if (!link) return null;
  const refresh = unseal(link.refreshToken);
  try {
    if (!refresh) throw new SpotifyGone();
    const token = await refreshSpotify(refresh);
    // Spotify sometimes rotates the refresh token: keep the newest one.
    if (token.refreshToken !== refresh) await tx.update(playerSpotify)
      .set({ refreshToken: seal(token.refreshToken), updatedAt: new Date() }).where(eq(playerSpotify.player, player));
    return token;
  } catch (error) {
    if (!(error instanceof SpotifyGone)) throw error;
    await tx.delete(playerSpotify).where(eq(playerSpotify.player, player));
    return null;
  }
}

type Track = { id?: string | null; name?: string; type?: string; is_local?: boolean; artists?: { name?: string }[]; album?: { release_date?: string } };
/** The few fields of Spotify's answers that are read here. */
type SpotifyReply = Track & { release_date?: string; tracks?: { items?: Track[] }; items?: { track?: Track; item?: Track }[]; next?: string | null };

export async function spotifyGet(path: string, accessToken: string, body?: object): Promise<SpotifyReply> {
  let response: Response;
  try {
    response = await fetch("https://api.spotify.com/v1" + path, { method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${accessToken}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(10_000), cache: "no-store" });
  } catch {
    throw new PlayerError(503, msg("A Spotify most nem érhető el. Próbáld újra."));
  }
  if (response.status === 401) throw new PlayerError(409, msg("A Spotify-kapcsolat lejárt. Csatlakoztasd újra."));
  if (response.status === 403) throw new PlayerError(409, msg("Ehhez a Spotify-kapcsolatot újra kell engedélyezned a lejátszólisták kezeléséhez. Csatlakoztasd újra."));
  if (response.status === 404) throw new PlayerError(404, msg("Ez a Spotify-link nem található, vagy privát."));
  if (response.status === 429) throw new PlayerError(429, msg("A Spotify most korlátoz. Próbáld újra egy perc múlva."));
  if (!response.ok) throw new PlayerError(503, msg("A Spotify most nem érhető el. Próbáld újra."));
  return response.json();
}

/** "Song - 2011 Remaster" and "Song (Remastered 2009)" are the same recording the catalog lists without the suffix. */
export function plainTitle(title: string) {
  return title.replace(/\s+-\s+(?:\d{4}\s+)?(?:digital\s+)?remaster(?:ed)?(?:\s+\d{4})?(?:\s+version)?\s*$/i, "")
    .replace(/\s*[([]\s*(?:\d{4}\s+)?(?:digital\s+)?remaster(?:ed)?(?:\s+\d{4})?(?:\s+version)?\s*[)\]]\s*$/i, "").trim() || title;
}

function rowOf(track: Track | null | undefined, albumYear?: string): ImportRow | null {
  if (!track?.name || track.is_local || (track.type && track.type !== "track")) return null;
  const year = (track.album?.release_date ?? albumYear ?? "").slice(0, 4);
  return { artist: track.artists?.[0]?.name ?? "", title: plainTitle(track.name), year, spotifyId: track.id ?? undefined, approx: true };
}

/** Every track a link points to, in order. `year` is the release year of the album, which is only a hint. */
export async function tracksOf(ref: SpotifyRef, accessToken: string): Promise<ImportRow[]> {
  if (ref.kind === "track") {
    const row = rowOf(await spotifyGet(`/tracks/${ref.id}`, accessToken));
    return row ? [row] : [];
  }
  if (ref.kind === "album") {
    const album = await spotifyGet(`/albums/${ref.id}`, accessToken);
    return (album.tracks?.items ?? []).flatMap(track => rowOf(track, album.release_date) ?? []);
  }
  const rows: ImportRow[] = [];
  const fields = "items(track(id,name,type,is_local,artists(name),album(release_date)),item(id,name,type,is_local,artists(name),album(release_date))),next";
  for (let offset = 0; rows.length < playlistMax; offset += 100) {
    let page: SpotifyReply;
    try {
      page = await spotifyGet(`/playlists/${ref.id}/tracks?limit=100&offset=${offset}&fields=${encodeURIComponent(fields)}`, accessToken);
    } catch (error) {
      // Spotify has been moving this endpoint to /items.
      if (!(error instanceof PlayerError) || error.status !== 404 || offset) throw error;
      page = await spotifyGet(`/playlists/${ref.id}/items?limit=100&offset=${offset}`, accessToken);
    }
    for (const entry of page.items ?? []) {
      const row = rowOf(entry.track ?? entry.item);
      if (row) rows.push(row);
    }
    if (!page.next) break;
  }
  return rows.slice(0, playlistMax);
}

/** Saves `ids` as a new private playlist in the player's Spotify account and returns its address. */
export async function createPlaylist(name: string, ids: string[], accessToken: string) {
  const made = await spotifyGet("/me/playlists", accessToken, { name, public: false, description: "Music Game" });
  const id = (made as { id?: string }).id;
  if (!id) throw new PlayerError(503, msg("A Spotify most nem érhető el. Próbáld újra."));
  let path = `/playlists/${id}/tracks`;
  for (let from = 0; from < ids.length; from += 100) {
    const body = { uris: ids.slice(from, from + 100).map(track => `spotify:track:${track}`) };
    try { await spotifyGet(path, accessToken, body); }
    catch (error) {
      // Spotify has been moving this endpoint to /items.
      if (!(error instanceof PlayerError) || error.status !== 404 || from) throw error;
      path = `/playlists/${id}/items`;
      await spotifyGet(path, accessToken, body);
    }
  }
  return `https://open.spotify.com/playlist/${id}`;
}
