"use client";

import { useSyncExternalStore } from "react";

/** What the party screen shows. Belongs to this device, not to the game. */
export interface DisplayPrefs {
  /** The scan code stays up while Spotify plays the song here. */
  qrWhilePlaying: boolean;
  /** How well known the revealed song is. */
  popularity: boolean;
  /** The "stop, I know it" buttons. */
  buzzer: boolean;
  /** Whether the answer to a stop is said out loud or typed in. */
  stopAnswers: "shout" | "text";
}

const KEY = "music-game:display";
const defaults: DisplayPrefs = { qrWhilePlaying: false, popularity: true, buzzer: true, stopAnswers: "shout" };
const listeners = new Set<() => void>();
let cached: DisplayPrefs | null = null;

function read(): DisplayPrefs {
  if (cached) return cached;
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<DisplayPrefs>;
    cached = {
      qrWhilePlaying: typeof stored.qrWhilePlaying === "boolean" ? stored.qrWhilePlaying : defaults.qrWhilePlaying,
      popularity: typeof stored.popularity === "boolean" ? stored.popularity : defaults.popularity,
      buzzer: typeof stored.buzzer === "boolean" ? stored.buzzer : defaults.buzzer,
      stopAnswers: stored.stopAnswers === "text" ? "text" : defaults.stopAnswers,
    };
  } catch {
    cached = defaults;
  }
  return cached;
}

export function setDisplayPrefs(change: Partial<DisplayPrefs>) {
  cached = { ...read(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(cached));
  } catch {
    // A browser that refuses storage keeps the choice until the page is left.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useDisplayPrefs() {
  return useSyncExternalStore(subscribe, read, () => defaults);
}
