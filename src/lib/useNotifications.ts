"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { PlayerNotifications } from "./notificationTypes";

export type NotificationState = PlayerNotifications & { loaded: boolean };

const initial: NotificationState = { loaded: false, profile: null, friendRequests: 0, duels: 0 };
let state = initial;
const listeners = new Set<() => void>();
let inFlight: Promise<void> | null = null;

function emit(next: NotificationState) {
  state = next;
  listeners.forEach(listener => listener());
}

/** Re-reads the badge counts, e.g. after accepting a friend request or submitting a duel. */
export function refreshNotifications() {
  inFlight ??= fetch("/api/player/notifications", { cache: "no-store" })
    .then(async response => {
      if (!response.ok) throw new Error();
      emit({ ...(await response.json() as PlayerNotifications), loaded: true });
    })
    // A failed poll keeps the last known counts; the next focus or interval tries again.
    .catch(() => { if (!state.loaded) emit({ ...initial, loaded: true }); })
    .finally(() => { inFlight = null; });
  return inFlight;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// Returning to the page refreshes at once. The timer is kept long so that an open tab does not
// keep the database awake, which pauses itself after five idle minutes.
const POLL_MS = 10 * 60_000;

/** Shared signed-in profile and badge counts for the shell, the home page and the menus. */
export function useNotifications(enabled = true) {
  const snapshot = useSyncExternalStore(subscribe, () => state, () => initial);
  useEffect(() => {
    if (!enabled) return;
    void refreshNotifications();
    const visible = () => { if (document.visibilityState === "visible") void refreshNotifications(); };
    const timer = window.setInterval(visible, POLL_MS);
    window.addEventListener("focus", visible);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", visible);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [enabled]);
  return snapshot;
}
