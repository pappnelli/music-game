"use client";

import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { playerApi } from "./playerClient";

export type SpotifyLink = { signedIn: boolean; linked: boolean; spotifyUser?: string | null };
const unlinked: SpotifyLink = { signedIn: false, linked: false };

/** An access token and the moment (epoch ms) it stops working. */
export type IssuedToken = { token: string; expiresAt: number };

/** How much life a token needs for a single API call, and for the web player, which holds on to it. */
export const callValidity = 120_000;
export const playerValidity = 50 * 60_000;

let link: SpotifyLink | null = null;
let loading: Promise<SpotifyLink> | null = null;
let tokenRequest: Promise<IssuedToken | null | undefined> | null = null;
let issued: IssuedToken | null = null;
const listeners = new Set<() => void>();
const publish = (next: SpotifyLink) => { link = next; issued = null; listeners.forEach(listener => listener()); };

/**
 * Whether this browser's profile has a Spotify account linked. An answer is remembered until it changes; a question
 * that got no answer (offline, a phone that has just woken up, a server error) is asked again next time.
 */
export function loadSpotifyLink(force = false) {
  if (force) { loading = null; link = null; }
  loading ??= playerApi<SpotifyLink>("player/spotify").then(
    next => { publish(next); return next; },
    error => {
      const status = (error as { status?: number }).status ?? 0;
      if (status >= 400 && status < 500 && status !== 408 && status !== 429) { publish(unlinked); return unlinked; }
      loading = null;
      return link ?? unlinked;
    });
  return loading;
}

/**
 * An access token from the profile's stored link, good for at least `minValidity` more (Infinity: a new one).
 * null: no (working) link; undefined: Spotify unreachable.
 */
export async function linkedSpotifyToken(minValidity = callValidity): Promise<IssuedToken | null | undefined> {
  const state = link ?? await loadSpotifyLink();
  if (!link) return undefined;
  if (!state.linked) return null;
  if (issued && issued.expiresAt - Date.now() > minValidity) return issued;
  // Everyone who notices the expiry at the same moment waits for the same new token.
  tokenRequest ??= requestLinkedToken(state).finally(() => { tokenRequest = null; });
  return tokenRequest;
}

async function requestLinkedToken(state: SpotifyLink): Promise<IssuedToken | null | undefined> {
  try {
    const { accessToken, expiresIn } = await playerApi<{ accessToken: string; expiresIn: number }>("player/spotify", { action: "token" });
    return (issued = { token: accessToken, expiresAt: Date.now() + expiresIn * 1000 });
  } catch (error) {
    const status = (error as { status?: number }).status;
    // 404: Spotify dropped the link (access revoked). Anything else is a passing failure.
    if (status === 404) { publish({ ...state, linked: false, spotifyUser: null }); return null; }
    return undefined;
  }
}

const sessionRequests = new Map<boolean, Promise<IssuedToken | null | undefined>>();
/** Asking the session endpoint also refreshes the browser's own sign-in. null: signed out; undefined: unreachable. */
function browserSpotifyToken(minValidity: number) {
  const forPlayer = minValidity > callValidity;
  let running = sessionRequests.get(forPlayer);
  if (!running) {
    running = requestBrowserToken(minValidity).finally(() => sessionRequests.delete(forPlayer));
    sessionRequests.set(forPlayer, running);
  }
  return running;
}

async function requestBrowserToken(minValidity: number): Promise<IssuedToken | null | undefined> {
  try {
    const res = await fetch("/api/auth/session" + (minValidity > callValidity ? "?player=1" : ""), { cache: "no-store" });
    if (!res.ok) return undefined;
    const session = await res.json();
    if (session?.error === "SpotifyUnavailable") return undefined;
    if (session?.error || !session?.accessToken) return null;
    return { token: session.accessToken, expiresAt: Number(session.accessTokenExpires) || Date.now() + callValidity };
  } catch {
    return undefined;
  }
}

/**
 * The token to talk to Spotify with: the profile's stored link first, this browser's own sign-in as the fallback.
 * Ask again before every use and never keep the answer, since tokens die after an hour.
 * null: only signing in to Spotify can help; undefined: a passing failure.
 */
export async function spotifyToken(minValidity = callValidity): Promise<IssuedToken | null | undefined> {
  const stored = await linkedSpotifyToken(minValidity);
  if (stored) return stored;
  const browser = await browserSpotifyToken(minValidity);
  // A link that could not be asked right now is no reason to ask the player to sign in again.
  return browser ?? (stored === undefined ? undefined : browser);
}

export async function unlinkSpotify() {
  await playerApi("player/spotify", { action: "unlink" });
  publish({ signedIn: true, linked: false, spotifyUser: null });
}

/** Whether this page has seen a working Spotify sign-in of the browser. next-auth calls a failed request "signed out". */
let browserSeen = false;

let linking: Promise<void> | null = null;
/** Keeps a fresh Spotify sign-in on the profile for good. A failed attempt is simply tried again next visit. */
async function linkNow() {
  linking ??= playerApi<SpotifyLink & { linked: boolean }>("player/spotify", { action: "link" })
    .then(next => publish({ signedIn: true, linked: next.linked, spotifyUser: next.spotifyUser }))
    .catch(() => {}).finally(() => { linking = null; });
  return linking;
}

/**
 * Is Spotify connected? Either through the profile's stored link (it never expires and follows the player to any
 * device) or through this browser's own Spotify sign-in. When a signed-in player has just signed in to Spotify,
 * the sign-in is moved onto the profile here.
 */
export function useSpotifyConnection(enabled = true) {
  const { data: session, status } = useSession();
  const [state, setState] = useState<SpotifyLink | null>(link);
  useEffect(() => {
    if (!enabled) return;
    const sync = () => setState(link);
    listeners.add(sync);
    void loadSpotifyLink().then(setState);
    // A question that got no answer is asked again when the network or the tab comes back, and every half minute.
    const retry = () => { if (!link && document.visibilityState === "visible") void loadSpotifyLink(); };
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", retry);
    const timer = setInterval(retry, 30_000);
    return () => {
      listeners.delete(sync);
      window.removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", retry);
      clearInterval(timer);
    };
  }, [enabled]);

  // Only a refused refresh ends the sign-in. "Unauthenticated" counts once the server has said so itself.
  const signedInNow = status === "authenticated" && session?.error !== "RefreshAccessTokenError";
  const [trusted, setTrusted] = useState(browserSeen);
  if (status === "authenticated" && trusted !== signedInNow) setTrusted(signedInNow);
  useEffect(() => {
    if (status === "authenticated") { browserSeen = signedInNow; return; }
    if (status !== "unauthenticated" || !trusted) return;
    let current = true;
    const check = () => void browserSpotifyToken(callValidity).then(answer => {
      if (current && answer === null) { browserSeen = false; setTrusted(false); }
    });
    check();
    window.addEventListener("online", check);
    return () => { current = false; window.removeEventListener("online", check); };
  }, [status, signedInNow, trusted]);
  const browserLogin = status === "authenticated" ? signedInNow : status === "unauthenticated" && trusted;
  const canLink = enabled && browserLogin && !!state?.signedIn && !state.linked;
  useEffect(() => { if (canLink) void linkNow(); }, [canLink]);

  const refresh = useCallback(() => loadSpotifyLink(true).then(setState), []);
  return {
    connected: !!state?.linked || browserLogin,
    linked: !!state?.linked,
    signedIn: !!state?.signedIn,
    spotifyUser: state?.spotifyUser ?? null,
    /** Still finding out; do not show a connect button yet. */
    loading: status === "loading" || (enabled && state === null),
    refresh,
  };
}
