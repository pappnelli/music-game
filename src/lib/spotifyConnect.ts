/** Spotify Connect: plays on a device that runs Spotify itself, such as the app in the background of this phone. */
import { spotifyToken } from "./spotifyConnection";

export type ConnectDevice = { id: string; name: string; type: string; active: boolean };
/** `login`: sign in to Spotify again; `premium`: the account may not be controlled; `no-device`: no Spotify is awake. */
export type PlaybackFailure = "login" | "premium" | "no-device" | "failed";

async function call(path: string, init?: RequestInit): Promise<Response | PlaybackFailure> {
  const send = (token: string) => fetch("https://api.spotify.com/v1/me/player" + path, {
    ...init, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  }).catch(() => null);
  let issued = await spotifyToken();
  if (!issued) return issued === null ? "login" : "failed";
  let response = await send(issued.token);
  if (response?.status === 401) {
    issued = await spotifyToken(Infinity);
    if (!issued) return issued === null ? "login" : "failed";
    response = await send(issued.token);
  }
  if (!response) return "failed";
  if (response.ok) return response;
  if (response.status === 401) return "login";
  if (response.status === 404) return "no-device";
  if (response.status === 403 && (await response.text().catch(() => "")).includes("PREMIUM")) return "premium";
  return "failed";
}

export async function spotifyDevices(): Promise<ConnectDevice[] | PlaybackFailure> {
  const response = await call("/devices", { cache: "no-store" });
  if (typeof response === "string") return response;
  const body = await response.json().catch(() => null) as { devices?: { id: string | null; name: string; type: string; is_active: boolean; is_restricted: boolean }[] } | null;
  return (body?.devices ?? []).flatMap(device => device.id && !device.is_restricted
    ? [{ id: device.id, name: device.name, type: device.type, active: device.is_active }] : []);
}

/** The device to use when the player named none: on a phone its own Spotify first, otherwise the one already in use. */
export function pickDevice(devices: ConnectDevice[], onPhone: boolean): ConnectDevice | null {
  const phones = onPhone ? devices.filter(device => device.type.toLowerCase() === "smartphone") : [];
  const pool = phones.length ? phones : devices;
  return pool.find(device => device.active) ?? pool[0] ?? null;
}

export async function playOnDevice(trackId: string, deviceId: string): Promise<PlaybackFailure | null> {
  const response = await call(`/play?device_id=${encodeURIComponent(deviceId)}`, {
    method: "PUT", body: JSON.stringify({ uris: [`spotify:track:${trackId}`] }),
  });
  return typeof response === "string" ? response : null;
}

export async function setDevicePlaying(deviceId: string, playing: boolean): Promise<PlaybackFailure | null> {
  const response = await call(`/${playing ? "play" : "pause"}?device_id=${encodeURIComponent(deviceId)}`, { method: "PUT" });
  return typeof response === "string" ? response : null;
}
