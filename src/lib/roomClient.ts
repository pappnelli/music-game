import { RequestError } from "./playerClient";
import type { createRoom } from "./roomTypes";
import type { z } from "zod";

export const lastRoomKey = "music-game:last-room";

type CreateOptions = Pick<z.infer<typeof createRoom>, "mode" | "player">;
let createOptions: CreateOptions = {};
/** How the next room is opened. Chosen on the room's first screen, before the shared setup form sends the rules. */
export function setRoomCreateOptions(options: CreateOptions) {
  createOptions = options;
}

export async function roomApi<T>(id: string, body?: object): Promise<T> {
  const payload = body && !id ? { ...body, ...createOptions } : body;
  const response = await fetch("/api/rooms" + (id ? "/" + id : ""), {
    method: payload ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(12000),
    headers: payload ? { "Content-Type": "application/json" } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new RequestError(response.status, data.error);
  return data;
}
