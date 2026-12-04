"use client";

import { useSyncExternalStore } from "react";

// Preferences, kept in localStorage. For a signed-in profile ProfileSettingsSync also saves them
// to the server. The theme is stored separately by next-themes under "theme".

export interface Settings {
  /** Playback volume, 0-100. Applies to the in-app clip player and the Spotify web player. */
  volume: number;
  haptics: boolean;
  reduceMotion: boolean;
  /** Short signals after a guess, a reveal and a win. */
  soundEffects: boolean;
  /** Bigger interface for a screen watched from across the room. null: on only in a TV browser.
      Belongs to the device, so it is not saved to the profile. */
  tvMode: boolean | null;
}

export const settingsKey = "music-game:settings:v1";
export const defaultSettings: Settings = { volume: 100, haptics: true, reduceMotion: false, soundEffects: true, tvMode: null };

/** Reads a stored value defensively: anything missing or malformed falls back to the default. */
export function parseSettings(raw: string | null): Settings {
  try {
    const saved = JSON.parse(raw ?? "null") as Partial<Settings> | null;
    if (!saved || typeof saved !== "object") return defaultSettings;
    const volume = Number(saved.volume ?? defaultSettings.volume);
    return {
      volume: Number.isFinite(volume) ? Math.min(100, Math.max(0, Math.round(volume))) : defaultSettings.volume,
      haptics: typeof saved.haptics === "boolean" ? saved.haptics : defaultSettings.haptics,
      reduceMotion: typeof saved.reduceMotion === "boolean" ? saved.reduceMotion : defaultSettings.reduceMotion,
      soundEffects: typeof saved.soundEffects === "boolean" ? saved.soundEffects : defaultSettings.soundEffects,
      tvMode: typeof saved.tvMode === "boolean" ? saved.tvMode : defaultSettings.tvMode,
    };
  } catch {
    return defaultSettings;
  }
}

// Only browsers that name themselves as a TV: screen size cannot tell a TV from a large monitor.
const tvBrowser = /SMART-TV|SmartTV|Smart-TV|Tizen|Web0S|webOS\.TV|NetCast|Android TV|GoogleTV|AppleTV|CrKey|HbbTV|VIDAA|BRAVIA|\bAFT[A-Z]{1,3}\b/;
export const isTvBrowser = (userAgent: string) => tvBrowser.test(userAgent);

/** The effective TV mode. Call only where `navigator` exists, or after mounting. */
export const tvModeOn = ({ tvMode }: Settings) => tvMode ?? (typeof navigator !== "undefined" && isTvBrowser(navigator.userAgent));

const listeners = new Set<() => void>();
let cache: { raw: string | null; value: Settings } = { raw: null, value: defaultSettings };
// Used when storage is blocked (private mode): the choice still holds until the page is closed.
let memory: string | null = null;

export function readSettings(): Settings {
  if (typeof window === "undefined") return defaultSettings;
  let raw = memory;
  try { raw = localStorage.getItem(settingsKey) ?? memory; } catch { /* storage blocked */ }
  if (raw !== cache.raw) cache = { raw, value: parseSettings(raw) };
  return cache.value;
}

export function updateSettings(patch: Partial<Settings>) {
  memory = JSON.stringify({ ...readSettings(), ...patch });
  try { localStorage.setItem(settingsKey, memory); } catch { /* storage blocked */ }
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Changes made in another tab (e.g. the settings page next to a running party).
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useSettings() {
  return useSyncExternalStore(subscribe, readSettings, () => defaultSettings);
}
