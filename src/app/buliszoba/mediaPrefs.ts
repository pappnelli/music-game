"use client";

import { useSyncExternalStore } from "react";

/** How this device takes part in the song. Belongs to the device, not to a room. */
export interface MediaPrefs {
  /** The round's QR code is on screen. */
  qr: boolean;
  /** On a shared display: the song does not play here. */
  displayMuted: boolean;
}

const KEY = "music-game:room-media";
const defaults: MediaPrefs = { qr: false, displayMuted: false };
const listeners = new Set<() => void>();
let cached: MediaPrefs | null = null;

function read(): MediaPrefs {
  if (cached) return cached;
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<MediaPrefs>;
    cached = { qr: stored.qr === true, displayMuted: stored.displayMuted === true };
  } catch {
    cached = defaults;
  }
  return cached;
}

export function setMediaPref(change: Partial<MediaPrefs>) {
  cached = { ...read(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(cached));
  } catch {
    // A browser that refuses storage keeps the choice until the page is left.
  }
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useMediaPrefs() {
  return useSyncExternalStore(subscribe, read, () => defaults);
}
