import { RequestError } from "./playerClient";

export const lastRoomKey = "music-game:last-room";

export async function roomApi<T>(id: string, body?: object): Promise<T> {
  const response = await fetch("/api/rooms" + (id ? "/" + id : ""), {
    method: body ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(12000),
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new RequestError(response.status, data.error);
  return data;
}
