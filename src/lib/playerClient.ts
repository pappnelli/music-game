import type { PlayerHome } from "./playerTypes";
import { msg, pageLocale, translate } from "@/lib/i18n/core";

export class RequestError extends Error {
  constructor(public status: number, message: string, public fields: Record<string, string> = {}) { super(message); }
}
export async function playerApi<T>(route: "player" | "player/spotify" | "decks/spotify" | "player/export" | "player/handle" | "player/history" | "player/mail" | "player/settings" | "push" | "decks" | "friends" | "duels" | "backstage/admins", body?: object, query?: URLSearchParams, keepalive?: boolean): Promise<T> {
  const response = await fetch("/api/" + route + (query ? "?" + query : ""), { method: body ? "POST" : "GET", cache: "no-store", keepalive,
    headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const value = await response.json();
  if (!response.ok) throw new RequestError(response.status, value.error ?? msg("Sikertelen kérés."), value.fields);
  return value;
}
export const fieldsOf = (e: unknown) => e instanceof RequestError ? e.fields : {};
export const playerHome = () => playerApi<PlayerHome>("player");
/** Server messages arrive translated; texts raised in the browser are translated here. */
export const messageOf = (e: unknown) => translate(pageLocale(), e instanceof Error ? e.message : msg("A művelet sikertelen."));
export const privateKey = (mode: "party" | "solo") => "music-game:launch:" + mode;
export const profileChange = "music-game:profile-change";
export function leaveProfile(target = "/paklik") {
  localStorage.removeItem(privateKey("party"));
  localStorage.removeItem(privateKey("solo"));
  localStorage.setItem(profileChange, crypto.randomUUID());
  location.replace(target);
}

let pending: Promise<unknown> = Promise.resolve();
export function saveProgress<T extends { launch?: { id: string } }>(state: T) {
  if (!state.launch) return Promise.resolve();
  const id = state.launch.id;
  pending = pending.catch(() => {}).then(() => playerApi("decks", { action: "progress", id, progress: state }));
  return pending;
}
export function resumeProgress<T>(id: string) {
  return playerApi<{ progress: T }>("decks", { action: "resume", id }).then(r => r.progress);
}
export function pendingProgress() { return pending; }
