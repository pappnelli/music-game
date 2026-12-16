/** Keeps the browser's own Spotify sign-in (the next-auth JWT) supplied with a working access token. */

/** Spotify no longer honours the refresh token: only signing in again helps. */
export const refreshDenied = "RefreshAccessTokenError";
/** The token has run out and Spotify could not be asked for a new one right now: worth trying again. */
export const refreshUnavailable = "SpotifyUnavailable";

/** A minute, so a token never runs out between handing it out and using it. */
export const usualMargin = 60_000;
/** For the web player, which holds on to its token: nearly the full hour must still be ahead. */
export const playerMargin = 50 * 60_000;

type Token = Record<string, unknown> & { accessToken?: string; refreshToken?: string; accessTokenExpires?: number | null; error?: string };
type Account = { access_token?: string; refresh_token?: string; expires_at?: number; expires_in?: number; scope?: string };
type Answer = { status: number; ok: boolean; value: { access_token?: string; refresh_token?: string; expires_in?: number; error?: string } };

const inFlight = new Map<string, Promise<Answer>>();
/** Answers that replaced the refresh token: the old one is spent, so whoever still arrives with it gets the same answer. */
const rotated = new Map<string, { answer: Answer; at: number }>();
const rotatedFor = 120_000;

/** One call to Spotify per refresh token: at the hour mark several requests notice the expiry at the same time. */
function exchange(refreshToken: string, request: typeof fetch, now: number): Promise<Answer> {
  for (const [key, entry] of rotated) if (Math.abs(now - entry.at) > rotatedFor) rotated.delete(key);
  const done = rotated.get(refreshToken);
  if (done) return Promise.resolve(done.answer);
  let running = inFlight.get(refreshToken);
  if (!running) {
    running = (async () => {
      const response = await request("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${Buffer.from(`${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`).toString("base64")}`,
        },
        body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }),
        signal: AbortSignal.timeout(10_000),
      });
      const answer: Answer = { status: response.status, ok: response.ok, value: await response.json().catch(() => ({})) };
      if (answer.ok && answer.value.access_token && answer.value.refresh_token && answer.value.refresh_token !== refreshToken)
        rotated.set(refreshToken, { answer, at: now });
      return answer;
    })().finally(() => inFlight.delete(refreshToken));
    inFlight.set(refreshToken, running);
  }
  return running;
}

/** The token of a fresh sign-in. next-auth passes `expires_at` (seconds); `expires_in` does not survive its copying. */
export function signedInToken(account: Account, user: unknown, now = Date.now()): Token {
  return {
    accessToken: account.access_token,
    refreshToken: account.refresh_token,
    accessTokenExpires: account.expires_at ? account.expires_at * 1000 : now + (account.expires_in ?? 3600) * 1000,
    scope: account.scope,
    user,
  };
}

/** `token` itself while it is good for at least `margin` more, otherwise a refreshed one. */
export async function currentToken(token: Token, margin = usualMargin, request: typeof fetch = fetch, now = Date.now()): Promise<Token> {
  const expires = Number(token.accessTokenExpires ?? 0);
  if (token.accessToken && !token.error && now < expires - margin) return token;
  try {
    const { status, ok, value } = await exchange(String(token.refreshToken ?? ""), request, now);
    if (status === 400 && value.error === "invalid_grant") return { ...token, error: refreshDenied };
    if (!ok || !value.access_token) throw new Error(value.error ?? `HTTP ${status}`);
    return {
      ...token,
      error: undefined,
      accessToken: value.access_token,
      accessTokenExpires: now + (Number(value.expires_in) || 3600) * 1000,
      refreshToken: value.refresh_token ?? token.refreshToken,
    };
  } catch (error) {
    console.error("Spotify token refresh failed:", error);
    // A passing failure must not look like a sign-out: the old token serves until it really runs out.
    if (token.accessToken && now < expires) return { ...token, error: undefined };
    return { ...token, error: refreshUnavailable };
  }
}
