import type { NextRequest } from "next/server";
import NextAuth, { type NextAuthOptions } from "next-auth";
import SpotifyProvider from "next-auth/providers/spotify";

import { currentToken, playerMargin, signedInToken, usualMargin } from "@/lib/server/spotifySession";
import { spotifyScopes as SCOPES } from "@/lib/spotifyLinks";

// The browser's own Spotify sign-in lasts a year. The profile keeps its own stored link for good (see /api/player/spotify).
const YEAR = 365 * 24 * 60 * 60;

const options = (margin: number): NextAuthOptions => ({
  session: { strategy: "jwt", maxAge: YEAR },
  jwt: { maxAge: YEAR },
  providers: [
    SpotifyProvider({
      clientId: process.env.SPOTIFY_CLIENT_ID!,
      clientSecret: process.env.SPOTIFY_CLIENT_SECRET!,
      authorization: `https://accounts.spotify.com/authorize?scope=${encodeURIComponent(SCOPES)}`,
    }),
  ],
  callbacks: {
    async jwt({ token, account, user }) {
      if (account && user) return signedInToken(account, user);
      return currentToken(token, margin);
    },
    async session({ session, token }) {
      session.accessToken = token.accessToken as string | undefined;
      session.accessTokenExpires = token.accessTokenExpires as number | undefined;
      session.error = token.error as string | undefined;
      return session;
    },
  },
});

// `/api/auth/session?player=1` is how the web player asks: it needs a token with most of its hour left.
function handler(request: NextRequest, context: unknown) {
  const margin = request.nextUrl.searchParams.has("player") ? playerMargin : usualMargin;
  return NextAuth(options(margin))(request, context);
}

export { handler as GET, handler as POST };
