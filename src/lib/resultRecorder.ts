"use client";

import { useSyncExternalStore } from "react";
import type { NewResult } from "./historyTypes";
import { playerApi, RequestError } from "./playerClient";

// Results whose upload failed, kept in memory only: after a reload another player may use the browser.
let failed: NewResult[] = [];
const listeners = new Set<() => void>();
function emit(next: NewResult[]) {
  failed = next;
  listeners.forEach(listener => listener());
}

/** Adds a finished game to the signed-in player's history. Guests are ignored by the server. */
export async function recordResult(result: NewResult) {
  try {
    await playerApi("player/history", result);
    emit(failed.filter(other => other.id !== result.id));
  } catch (error) {
    // 404: profiles are switched off. 400: retrying the same data cannot succeed.
    if (error instanceof RequestError && [400, 404].includes(error.status)) return;
    emit([...failed.filter(other => other.id !== result.id), result]);
  }
}

export const retryResults = () => Promise.all(failed.map(recordResult));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** How many finished games are still waiting to be saved. */
export function useFailedResults() {
  return useSyncExternalStore(subscribe, () => failed.length, () => 0);
}
