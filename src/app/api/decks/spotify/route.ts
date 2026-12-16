import { randomUUID } from "node:crypto";
import { eq, like, or } from "drizzle-orm";
import { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { z } from "zod";
import { db, type Transaction } from "@/db";
import { songs } from "@/db/schema";
import { communityGenre, publicGenres } from "@/lib/genreLabels";
import { msg } from "@/lib/i18n/core";
import type { ImportRow } from "@/lib/deckImport";
import { withPopularity } from "@/lib/popularity";
import { playlistMax } from "@/lib/playerTypes";
import { limit } from "@/lib/server/playerAuth";
import { identity, PlayerError, playerRequest, reply, requirePlayer } from "@/lib/server/playerRequest";
import { linkedAccess, plainTitle, refreshSpotify, spotifyGet, tracksOf } from "@/lib/server/spotifyLink";
import { spotifyTrackId } from "@/lib/spotifyLinks";

/** A working Spotify token: the profile's stored link first, else this browser's own Spotify sign-in. */
async function accessToken(tx: Transaction, request: NextRequest, player: string | null) {
  let access = player ? (await linkedAccess(tx, player))?.accessToken : undefined;
  if (!access) {
    const login = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET }).catch(() => null);
    if (login && !login.error) {
      if (login.refreshToken && Number(login.accessTokenExpires ?? 0) < Date.now() + 60_000) {
        try { access = (await refreshSpotify(String(login.refreshToken))).accessToken; } catch { /* handled below */ }
      } else if (login.accessToken) access = String(login.accessToken);
    }
  }
  if (!access) throw new PlayerError(409, msg("Ehhez előbb csatlakoztasd a Spotify-fiókodat (Profil → Spotify-fiók)."));
  return access;
}

type PlaylistPage = { items?: ({ id?: string; name?: string; tracks?: { total?: number }; items?: { total?: number } } | null)[]; next?: string | null };
type FullTrack = { id?: string; name?: string; type?: string; artists?: { name?: string }[]; album?: { name?: string } };

export function POST(request: NextRequest) {
  return playerRequest(request, async () => {
    const body = await request.json();
    const action = z.enum(["playlists", "tracks", "publish"]).parse(body.action);
    return db.transaction(async tx => {
      const player = await identity(tx, request);
      const who = player ?? request.headers.get("x-forwarded-for") ?? "guest";

      if (action === "playlists") {
        await limit("spotify-playlists:" + who, 60);
        const access = await accessToken(tx, request, player);
        const playlists: { id: string; name: string; count: number | null }[] = [];
        for (let offset = 0; offset < 500; offset += 50) {
          const page = await spotifyGet(`/me/playlists?limit=50&offset=${offset}`, access) as unknown as PlaylistPage;
          for (const list of page.items ?? []) {
            if (list?.id) playlists.push({ id: list.id, name: list.name || "–", count: list.tracks?.total ?? list.items?.total ?? null });
          }
          if (!page.next) break;
        }
        return reply({ playlists });
      }

      if (action === "tracks") {
        const ids = z.array(z.string().regex(/^[A-Za-z0-9]{22}$/)).min(1).max(20).parse(body.ids);
        await limit("spotify-tracks:" + who, 60);
        const access = await accessToken(tx, request, player);
        const rows: ImportRow[] = [];
        let unreadable = 0;
        for (const id of ids) {
          // Spotify refuses the songs of some lists (its own editorial ones, for example); the others still count.
          try { rows.push(...await tracksOf({ kind: "playlist", id }, access)); }
          catch (error) {
            if (!(error instanceof PlayerError) || error.status === 429 || error.status === 503) throw error;
            if (++unreadable === ids.length) throw error;
          }
          if (rows.length >= playlistMax) break;
        }
        return reply({ rows: rows.slice(0, playlistMax), unreadable });
      }

      // publish: a track from a Spotify link (which is also what a song's QR code holds) joins the catalog everyone plays from.
      requirePlayer(player);
      const trackId = spotifyTrackId(z.string().max(300).parse(body.link));
      if (!trackId) throw new PlayerError(400, msg("Ez nem egy dal Spotify-linkje."));
      const year = z.number().int().min(1900, msg("Adj meg érvényes évszámot.")).max(new Date().getFullYear(), msg("Adj meg érvényes évszámot.")).parse(body.year);
      await limit("spotify-publish:" + who, 120);
      // Name and artist come from Spotify, not from the browser; only the year is the player's word.
      const track = await spotifyGet(`/tracks/${trackId}`, await accessToken(tx, request, player)) as unknown as FullTrack;
      if (!track.name || !track.artists?.[0]?.name || (track.type && track.type !== "track"))
        throw new PlayerError(404, msg("Ez a Spotify-link nem található, vagy privát."));
      const [known] = await tx.select().from(songs)
        .where(or(eq(songs.spotifyId, trackId), like(songs.spotifyId, `%/track/${trackId}%`))).limit(1).for("update");
      let row = known;
      if (!row) {
        [row] = await tx.insert(songs).values({ id: randomUUID(), title: plainTitle(track.name),
          artist: track.artists.map(artist => artist.name).filter(Boolean).join(", "), year,
          genres: [communityGenre], album: track.album?.name ?? null, spotifyId: trackId }).returning();
      } else if (!publicGenres(row.genres).length) {
        [row] = await tx.update(songs).set({ genres: [...row.genres, communityGenre] }).where(eq(songs.id, row.id)).returning();
      }
      return reply({ song: withPopularity({ id: row.id, title: row.title, artist: row.artist, year: row.year,
        genres: publicGenres(row.genres), album: row.album ?? undefined, spotifyId: row.spotifyId ?? undefined }) });
    });
  });
}
