"use client";

import { useSyncExternalStore } from "react";

/** Where the settings of this tab are kept, for the note on the settings page. */
export type ProfileSync = "guest" | "saved" | "error";

let state: ProfileSync = "guest";
const listeners = new Set<() => void>();

export function setProfileSync(next: ProfileSync) {
  if (next === state) return;
  state = next;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useProfileSync() {
  return useSyncExternalStore(subscribe, () => state, () => "guest" as const);
}
