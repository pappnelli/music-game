import assert from "node:assert/strict";
import test from "node:test";
import { reviewImport } from "../src/lib/deckImport";
import { songsToCsv } from "../src/lib/deckExport";
import { parseSpotifyRef, splitSpotifyLines, spotifyTrackId } from "../src/lib/spotifyLinks";
import { currentToken, playerMargin, refreshDenied, refreshUnavailable, signedInToken, usualMargin } from "../src/lib/server/spotifySession";
import { pickDevice } from "../src/lib/spotifyConnect";

const id = "4uLU6hMCjMI75M1A2tKUQC";
const song = (n: string, title: string, year: number, spotifyId?: string) =>
  ({ id: n, title, artist: "Queen", year, genres: [], spotifyId });

test("Spotify links, URIs and bare ids are recognised", () => {
  assert.deepEqual(parseSpotifyRef(`https://open.spotify.com/intl-hu/track/${id}?si=abc`), { kind: "track", id });
  assert.deepEqual(parseSpotifyRef(`spotify:playlist:${id}`), { kind: "playlist", id });
  assert.equal(parseSpotifyRef("https://example.com/track/" + id), null);
  assert.equal(spotifyTrackId(`https://open.spotify.com/track/${id}`), id);
  assert.equal(spotifyTrackId(`https://open.spotify.com/playlist/${id}`), null);
  assert.equal(spotifyTrackId(id), id);
});

test("pasted text keeps song lines and sets link lines apart", () => {
  const { refs, rest } = splitSpotifyLines(`Queen – Bohemian Rhapsody – 1975\nhttps://open.spotify.com/playlist/${id}\n\nABBA – Waterloo`);
  assert.deepEqual(refs, [{ kind: "playlist", id }]);
  assert.equal(rest.split("\n").filter(Boolean).length, 2);
});

test("a Spotify id finds the recording whatever the year says; an album year only hints", () => {
  const catalog = [song("a", "Bohemian Rhapsody", 1975, id), song("b", "Radio Ga Ga", 1984)];
  const [byId, hinted, strict] = reviewImport([
    { artist: "Queen", title: "Other name", year: "2011", spotifyId: id },
    { artist: "Queen", title: "Radio Ga Ga", year: "2011", approx: true },
    { artist: "Queen", title: "Radio Ga Ga", year: "2011" },
  ], catalog, {});
  assert.equal(byId.song?.id, "a");
  assert.equal(hinted.song?.id, "b");
  assert.equal(strict.issue, "year-mismatch");
});

test("the CSV export can be read back and cannot run as a formula", () => {
  const csv = songsToCsv([{ artist: 'AC/DC', title: 'Say "Hi", ok', year: 1980, spotifyId: id }, { artist: "=cmd", title: "x", year: 1 }]);
  const lines = csv.replace("\uFEFF", "").trim().split("\r\n");
  assert.equal(lines[0], "artist,title,year,spotify");
  assert.equal(lines[1], `AC/DC,"Say ""Hi"", ok",1980,https://open.spotify.com/track/${id}`);
  assert.ok(lines[2].startsWith("'=cmd"));
});

// A game left open for over an hour must keep playing: see src/lib/server/spotifySession.ts.
const hour = 3_600_000;
const answering = (status: number, body: object, calls: string[] = []) => (async (_url: unknown, init?: RequestInit) => {
  calls.push(String(init?.body));
  return new Response(JSON.stringify(body), { status });
}) as typeof fetch;

test("a sign-in keeps the expiry next-auth hands over", () => {
  const token = signedInToken({ access_token: "a", refresh_token: "r", expires_at: 2000 }, {}, 1000);
  assert.equal(token.accessTokenExpires, 2_000_000);
  assert.equal(signedInToken({ access_token: "a" }, {}, 1000).accessTokenExpires, 1000 + hour);
});

test("an access token is renewed once it has run out, and earlier for the web player", async () => {
  const stored = { accessToken: "old", refreshToken: "r", accessTokenExpires: hour };
  const calls: string[] = [];
  const spotify = answering(200, { access_token: "new", expires_in: 3600 }, calls);
  assert.equal((await currentToken(stored, usualMargin, spotify, 30 * 60_000)).accessToken, "old");
  assert.equal(calls.length, 0);
  const forPlayer = await currentToken(stored, playerMargin, spotify, 30 * 60_000);
  assert.equal(forPlayer.accessToken, "new");
  assert.equal(forPlayer.accessTokenExpires, 30 * 60_000 + hour);
  const later = await currentToken(stored, usualMargin, spotify, hour + 1);
  assert.equal(later.accessToken, "new");
  assert.equal(later.refreshToken, "r");
});

test("only a refused refresh ends the sign-in; a passing failure is retried", async () => {
  const stored = { accessToken: "old", refreshToken: "r", accessTokenExpires: hour };
  const down = answering(503, {});
  assert.equal((await currentToken(stored, playerMargin, down, 30 * 60_000)).error, undefined);
  const expired = await currentToken(stored, usualMargin, down, hour + 1);
  assert.equal(expired.error, refreshUnavailable);
  const recovered = await currentToken(expired, usualMargin, answering(200, { access_token: "new", expires_in: 3600 }), hour + 2);
  assert.equal(recovered.accessToken, "new");
  assert.equal(recovered.error, undefined);
  assert.equal((await currentToken(stored, usualMargin, answering(400, { error: "invalid_grant" }), hour + 1)).error, refreshDenied);
});

test("a phone plays on its own Spotify, a computer on the device already in use", () => {
  const laptop = { id: "l", name: "Laptop", type: "Computer", active: true };
  const phone = { id: "p", name: "Phone", type: "Smartphone", active: false };
  assert.equal(pickDevice([laptop, phone], true)?.id, "p");
  assert.equal(pickDevice([phone, laptop], false)?.id, "l");
  assert.equal(pickDevice([laptop], true)?.id, "l");
  assert.equal(pickDevice([], true), null);
});

test("two requests that hit the expiry at once share one refresh, also if Spotify rotates the refresh token", async () => {
  // Single-use refresh tokens: a second use of the same one is refused.
  const used = new Set<string>();
  const rotating = (async (_url: unknown, init?: RequestInit) => {
    const refresh = new URLSearchParams(String(init?.body)).get("refresh_token")!;
    if (used.has(refresh)) return new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 });
    used.add(refresh);
    await new Promise((resolve) => setTimeout(resolve, 20));
    return new Response(JSON.stringify({ access_token: "new", refresh_token: "r2", expires_in: 3600 }));
  }) as typeof fetch;
  const stored = { accessToken: "old", refreshToken: "rotating", accessTokenExpires: hour };
  const [first, second] = await Promise.all([
    currentToken(stored, usualMargin, rotating, hour + 1),
    currentToken(stored, usualMargin, rotating, hour + 1),
  ]);
  // A request that left the browser with the old cookie and arrives a moment later.
  const late = await currentToken(stored, usualMargin, rotating, hour + 2000);
  for (const token of [first, second, late]) {
    assert.equal(token.error, undefined);
    assert.equal(token.accessToken, "new");
    assert.equal(token.refreshToken, "r2");
  }
  assert.equal(used.size, 1);
});

test("an hour-old cookie comes back from /api/auth/session refreshed, with the rotated token, for another year", async () => {
  process.env.NEXTAUTH_SECRET = "test-secret-test-secret-test-secret";
  process.env.NEXTAUTH_URL = "http://127.0.0.1:3000";
  const { encode, decode } = await import("next-auth/jwt");
  const { NextRequest } = await import("next/server");
  // next-auth reads the request through next/headers, which only exists inside a running Next server.
  const headersModule = require.resolve("next/headers");
  require.cache[headersModule] = { id: headersModule, filename: headersModule, loaded: true, exports: {
    headers: async () => new Headers(),
    cookies: async () => ({ getAll: () => [{ name: "next-auth.session-token", value: cookie }] }),
  } } as unknown as NodeJS.Module;
  const { GET } = await import("../src/app/api/auth/[...nextauth]/route");
  const secret = process.env.NEXTAUTH_SECRET;
  const cookie = await encode({ secret, token: { accessToken: "old", refreshToken: "cookie-r1", accessTokenExpires: Date.now() - 5 * hour } });
  const real = globalThis.fetch;
  globalThis.fetch = answering(200, { access_token: "fresh", refresh_token: "cookie-r2", expires_in: 3600 });
  try {
    const response: Response = await GET(
      new NextRequest("http://127.0.0.1:3000/api/auth/session", { headers: { cookie: "next-auth.session-token=" + cookie } }),
      { params: Promise.resolve({ nextauth: ["session"] }) },
    );
    assert.equal((await response.json()).accessToken, "fresh");
    const set = response.headers.getSetCookie().find((value) => value.startsWith("next-auth.session-token="))!;
    const saved = await decode({ secret, token: decodeURIComponent(set.split(";")[0].slice(set.indexOf("=") + 1)) });
    assert.equal(saved?.refreshToken, "cookie-r2");
    const expires = new Date(/expires=([^;]+)/i.exec(set)![1]).getTime();
    assert.ok(expires - Date.now() > 360 * 24 * hour);
  } finally {
    globalThis.fetch = real;
  }
});

test("a phone that woke up without network is not told to sign in again once the network is back", async () => {
  const { spotifyToken } = await import("../src/lib/spotifyConnection");
  const real = globalThis.fetch;
  let online = false;
  globalThis.fetch = (async (url: unknown, init?: RequestInit) => {
    if (!online) throw new TypeError("Failed to fetch");
    const path = String(url);
    if (path.startsWith("/api/auth/session")) return Response.json({}); // linked on the profile, no Spotify cookie here
    if (init?.method === "POST") return Response.json({ accessToken: "linked", expiresIn: 3600 });
    return Response.json({ signedIn: true, linked: true });
  }) as typeof fetch;
  try {
    assert.equal(await spotifyToken(), undefined);
    online = true;
    assert.equal((await spotifyToken())?.token, "linked");
  } finally {
    globalThis.fetch = real;
  }
});

test("a web player that never answers does not block the next attempt to play", async () => {
  const { createConnector } = await import("../src/lib/spotifyReconnect");
  const connector = createConnector(() => {}, 30);
  const hung = { disconnect() {}, connect: () => new Promise<boolean>(() => {}) };
  assert.equal(await connector.reconnect(hung), null);
  const back = { disconnect() {}, connect: async () => { setTimeout(() => connector.set("device-2"), 5); return true; } };
  assert.equal(await connector.reconnect(back), "device-2");
  assert.equal(await connector.reconnect({ disconnect() {}, connect: async () => false }), null);
});
