"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { readSettings } from "./settings";

// Small wrappers around device APIs (Wake Lock, Fullscreen, Vibration, online state).
// Every one of them is a silent no-op where the browser does not support it.

/** Keeps the screen awake while `active` is true; re-requests the lock when the tab becomes visible again. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    async function request() {
      if (cancelled || document.visibilityState !== "visible" || (sentinel && !sentinel.released)) return;
      try {
        const lock = await navigator.wakeLock.request("screen");
        if (cancelled) void lock.release();
        else sentinel = lock;
      } catch {
        // Denied (battery saver, not visible, permissions policy) -- nothing to do.
      }
    }
    // The browser drops the lock whenever the page is hidden.
    const onVisibility = () => { if (document.visibilityState === "visible") void request(); };

    void request();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      if (sentinel && !sentinel.released) void sentinel.release().catch(() => {});
    };
  }, [active]);
}

function subscribeFullscreen(callback: () => void) {
  document.addEventListener("fullscreenchange", callback);
  return () => document.removeEventListener("fullscreenchange", callback);
}

/** Fullscreen state of the whole page. `supported` is false on iPhone Safari, which has no element fullscreen. */
export function useFullscreen() {
  const isFullscreen = useSyncExternalStore(subscribeFullscreen, () => !!document.fullscreenElement, () => false);
  const supported = useSyncExternalStore(subscribeFullscreen,
    () => !!document.fullscreenEnabled && typeof document.documentElement.requestFullscreen === "function", () => false);
  const toggle = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    } catch {
      // Refused (e.g. not triggered by a gesture) -- leave the page as it is.
    }
  }, []);
  return { supported, isFullscreen, toggle };
}

export type HapticPattern = "tap" | "success" | "error";
const patterns: Record<HapticPattern, number | number[]> = { tap: 15, success: [20, 60, 30], error: [60, 50, 60] };

/** A short vibration on phones that support it, skipped when turned off or when the player asked for reduced motion. */
export function haptic(pattern: HapticPattern = "tap") {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  const { haptics, reduceMotion } = readSettings();
  if (!haptics || reduceMotion || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  try { navigator.vibrate(patterns[pattern]); } catch { /* ignored */ }
}

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

/** `navigator.onLine`, kept current by the online/offline events. Assumes online during SSR. */
export function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}

/** True when the app runs as an installed PWA (home-screen icon) instead of a browser tab. */
export function useStandalone() {
  const [standalone, setStandalone] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(display-mode: standalone)");
    const update = () => setStandalone(query.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return standalone;
}
