import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { z } from "zod";
import { db } from "@/db";
import { playerSpotify } from "@/db/schema";
import { msg, translate } from "@/lib/i18n/core";
import { requestLocale } from "@/lib/i18n/server";
import type { ImportRow } from "@/lib/deckImport";
import { playlistMax } from "@/lib/playerTypes";
import { limit } from "@/lib/server/playerAuth";
import { identity, PlayerError, playerRequest, reply, requirePlayer } from "@/lib/server/playerRequest";
import { createPlaylist, linkedAccess, refreshSpotify, seal, SpotifyGone, spotifyGet, tracksOf } from "@/lib/server/spotifyLink";
import { parseSpotifyRef } from "@/lib/spotifyLinks";

/** The Spotify sign-in of the visitor's browser (next-auth), read on the server so its tokens never reach the page. */
async function browserLogin(request: NextRequest) {
  const jwt = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET }).catch(() => null);
  return jwt && !jwt.error ? jwt : null;
}

export function GET(request: NextRequest) {
  return playerRequest(request, () => db.transaction(async tx => {
    const player = await identity(tx, request);
    if (!player) return reply({ signedIn: false, linked: false });
    const [link] = await tx.select({ user: playerSpotify.spotifyUser, since: playerSpotify.createdAt })
      .from(playerSpotify).where(eq(playerSpotify.player, player));
    return reply({ signedIn: true, linked: !!link, spotifyUser: link?.user ?? null });
  }));
}

export function POST(request: NextRequest) {
  return playerRequest(request, async () => {
    const body = await request.json();
    const action = z.enum(["link", "unlink", "token", "import", "export"]).parse(body.action);
    return db.transaction(async tx => {
      const player = await identity(tx, request);

      /** A working Spotify token for this request: the profile's stored link first, else this browser's sign-in. */
      async function accessToken() {
        let access = player ? (await linkedAccess(tx, player))?.accessToken : undefined;
        if (!access) {
          const login = await browserLogin(request);
          const expires = Number(login?.accessTokenExpires ?? 0);
          // A browser session whose token has just run out is renewed by the page when it asks the session endpoint.
          if (login?.refreshToken && expires < Date.now() + 60_000) {
            try { access = (await refreshSpotify(String(login.refreshToken))).accessToken; } catch { /* handled below */ }
          } else access = login?.accessToken ? String(login.accessToken) : undefined;
        }
        return access;
      }

      if (action === "export") {
        const name = z.string().trim().min(1).max(100).parse(body.name);
        const ids = z.array(z.string().regex(/^[A-Za-z0-9]{22}$/)).min(1).max(playlistMax).parse(body.ids);
        await limit("spotify-export:" + (player ?? request.headers.get("x-forwarded-for") ?? "guest"), 10);
        const access = await accessToken();
        if (!access) throw new PlayerError(409, msg("A Spotify-lejátszólista létrehozásához előbb csatlakoztasd a Spotify-fiókodat (Profil → Spotify-fiók)."));
        return reply({ url: await createPlaylist(name, ids, access), count: ids.length });
      }

      if (action === "import") {
        const links = z.array(z.string().max(300)).min(1).max(20).parse(body.links);
        const refs = links.flatMap(link => parseSpotifyRef(link) ?? []);
        if (!refs.length) throw new PlayerError(400, msg("Ez nem Spotify-lejátszólista, album vagy dal linkje."));
        await limit("spotify-import:" + (player ?? request.headers.get("x-forwarded-for") ?? "guest"), 30);
        const access = await accessToken();
        if (!access) throw new PlayerError(409, msg("A Spotify-linkek importálásához előbb csatlakoztasd a Spotify-fiókodat (Profil → Spotify-fiók)."));
        const rows: ImportRow[] = [];
        for (const ref of refs) {
          rows.push(...await tracksOf(ref, access));
          if (rows.length >= playlistMax) break;
        }
        return reply({ rows: rows.slice(0, playlistMax) });
      }

      const owner = requirePlayer(player);
      if (action === "unlink") {
        await tx.delete(playerSpotify).where(eq(playerSpotify.player, owner));
        return reply({ linked: false });
      }
      if (action === "token") {
        const token = await linkedAccess(tx, owner);
        // Returned, not thrown: a throw would roll back the removal of a link that Spotify has revoked.
        if (!token) return NextResponse.json({ error: translate(requestLocale(request), msg("Nincs összekapcsolt Spotify-fiók.")) },
          { status: 404, headers: { "Cache-Control": "private, no-store" } });
        return reply({ accessToken: token.accessToken, expiresIn: token.expiresIn });
      }

      // link: the browser has just signed in to Spotify; keep that login on the profile for good.
      const login = await browserLogin(request);
      if (!login?.refreshToken) throw new PlayerError(409, msg("Előbb jelentkezz be a Spotifyba."));
      // A sign-in that is still fresh is stored as it is: refreshing it here could replace the refresh token
      // that the browser's cookie holds, and the browser would be signed out an hour later.
      let token = login.accessToken && login.scope && Number(login.accessTokenExpires ?? 0) > Date.now() + 60_000
        ? { accessToken: String(login.accessToken), refreshToken: String(login.refreshToken), scope: String(login.scope) }
        : null;
      try { token ??= await refreshSpotify(String(login.refreshToken)); }
      catch (error) {
        if (error instanceof SpotifyGone) throw new PlayerError(409, msg("A Spotify-kapcsolat lejárt. Csatlakoztasd újra."));
        throw error;
      }
      const me = await spotifyGet("/me", token.accessToken);
      const values = { spotifyUser: String(me.id), refreshToken: seal(token.refreshToken), scope: token.scope, updatedAt: new Date() };
      await tx.insert(playerSpotify).values({ player: owner, ...values })
        .onConflictDoUpdate({ target: playerSpotify.player, set: values });
      return reply({ linked: true, spotifyUser: values.spotifyUser });
    });
  });
}
