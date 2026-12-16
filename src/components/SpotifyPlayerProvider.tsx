"use client";

import { useSearchParams } from "next/navigation";
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { readSettings, useSettings } from "@/lib/settings";
import { callValidity, playerValidity, spotifyToken, useSpotifyConnection } from "@/lib/spotifyConnection";
import { registerMusic } from "@/lib/musicHold";

/** The parts of the SDK player used outside its setup. */
interface WebPlayer {
  connect(): Promise<boolean>;
  disconnect(): void;
  activateElement?(): Promise<void>;
  addListener(event: string, callback: (data: { device_id: string; message?: string }) => void): void;
  setVolume(volume: number): Promise<void>;
  togglePlay(): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  seek(positionMs: number): Promise<void>;
  getCurrentState(): Promise<{ paused?: boolean; position?: number; duration?: number; track_window?: { current_track?: { id?: string; linked_from?: { id?: string | null } } } } | null>;
}

/** "login" means only signing in to Spotify again can help. */
export type PlayResult = "ok" | "failed" | "login";

interface SpotifyContextValue {
  deviceId: string | null;
  play(trackId: string): Promise<PlayResult>;
  togglePlayback(trackId: string): Promise<boolean>;
  seekBy(trackId: string, seconds: number): Promise<boolean>;
  /** Call in a tap handler: mobile browsers only let audio start that a tap has unlocked. */
  unlock(): void;
  isPlaying(): Promise<boolean>;
}

const SpotifyPlayerContext = createContext<SpotifyContextValue | null>(null);

/** A player that holds a token with less life left than this reconnects before the next song. */
const reconnectBelow = 10 * 60_000;

/** `active` turns the web player on; without it, only addresses with `?playback=active` do. */
export const SpotifyPlayerProvider = ({ children, active }: { children: ReactNode; active?: boolean }) => {
  const [deviceId, setDeviceId] = useState<string | null>(null);

  const searchParams = useSearchParams();
  const isPlaybackActive = active ?? searchParams.get("playback") === "active";
  const { connected } = useSpotifyConnection(isPlaybackActive);

  // The SDK player's volume follows the app setting; 100% keeps the previous 0.8 default.
  const playerRef = useRef<WebPlayer | null>(null);
  const deviceRef = useRef<string | null>(null);
  const waitersRef = useRef<((id: string) => void)[]>([]);
  const reconnectingRef = useRef<Promise<string | null> | null>(null);
  /** When the token the SDK player was last given stops working; 0 before it was given one. */
  const sdkTokenExpiresRef = useRef(0);
  const { volume } = useSettings();
  useEffect(() => {
    void playerRef.current?.setVolume((volume / 100) * 0.8);
  }, [volume, deviceId]);

  const updateDevice = useCallback((id: string | null) => {
    deviceRef.current = id;
    setDeviceId(id);
    if (id) waitersRef.current.splice(0).forEach((resolve) => resolve(id));
  }, []);

  /** Drops the player's connection and builds it again; resolves with the new device, or null. */
  const reconnect = useCallback(() => {
    reconnectingRef.current ??= (async () => {
      const player = playerRef.current;
      if (!player) return null;
      player.disconnect();
      updateDevice(null);
      const ready = new Promise<string | null>((resolve) => {
        waitersRef.current.push(resolve);
        setTimeout(() => resolve(null), 6000);
      });
      return (await player.connect()) ? ready : null;
    })()
      .catch(() => null)
      .finally(() => {
        reconnectingRef.current = null;
      });
    return reconnectingRef.current;
  }, [updateDevice]);

  /** Starts `trackId` here, reconnecting once if Spotify has lost this device. */
  const play = useCallback(async (trackId: string): Promise<PlayResult> => {
    // Mobile browsers only allow audio that a tap has unlocked, so this comes before any waiting.
    void playerRef.current?.activateElement?.();
    let issued = await spotifyToken();
    if (!issued) return issued === null ? "login" : "failed";

    const put = (device: string, token: string) =>
      fetch(`https://api.spotify.com/v1/me/player/play?device_id=${device}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ uris: [`spotify:track:${trackId}`] }),
      }).catch(() => null);

    const send = async (device: string) => {
      const response = await put(device, issued!.token);
      if (response?.status !== 401) return response;
      // Refused although it looked valid: try a new one before telling the player to sign in.
      const renewed = await spotifyToken(Infinity);
      if (!renewed) return response;
      issued = renewed;
      return put(device, renewed.token);
    };

    // The SDK keeps the token it connected with. Renew it between songs, before it dies mid-game.
    const sdkExpires = sdkTokenExpiresRef.current;
    const stale = sdkExpires > 0 && sdkExpires - Date.now() < reconnectBelow;
    let device = stale ? await reconnect() : deviceRef.current ?? (await reconnect());
    if (!device) return "failed";
    let response = await send(device);
    if (response && (response.status === 404 || response.status >= 500)) {
      device = await reconnect();
      if (!device) return "failed";
      // Spotify's servers need a moment to learn about a device that has just connected.
      await new Promise((resolve) => setTimeout(resolve, 1000));
      response = await send(device);
    }
    if (response?.status === 401) return "login";
    return response?.ok ? "ok" : "failed";
  }, [reconnect]);

  /** Pauses or resumes `trackId` if the web player currently holds it; false means it has to be started. */
  const togglePlayback = useCallback(async (trackId: string) => {
    const player = playerRef.current;
    const state = await player?.getCurrentState();
    const current = state?.track_window?.current_track;
    if (!player || !current || (current.id !== trackId && current.linked_from?.id !== trackId)) return false;
    await player.togglePlay();
    return true;
  }, []);

  /** Jumps within `trackId`, backwards with a negative number; false if the player does not hold it. */
  const seekBy = useCallback(async (trackId: string, seconds: number) => {
    const player = playerRef.current;
    const state = await player?.getCurrentState();
    const track = state?.track_window?.current_track;
    if (!player || state?.position === undefined || (track?.id !== trackId && track?.linked_from?.id !== trackId)) return false;
    // Stops just short of the end, so that jumping forward never skips to another song.
    const end = Math.max(0, (state.duration ?? Infinity) - 1000);
    await player.seek(Math.max(0, Math.min(end, state.position + seconds * 1000)));
    return true;
  }, []);

  const unlock = useCallback(() => {
    void playerRef.current?.activateElement?.();
  }, []);

  const isPlaying = useCallback(async () => {
    const state = await playerRef.current?.getCurrentState();
    return !!state && !state.paused;
  }, []);

  useEffect(() => registerMusic({
    sounding: async () => {
      const state = await playerRef.current?.getCurrentState();
      return state ? !state.paused : null;
    },
    pause: () => playerRef.current?.pause(),
    resume: () => playerRef.current?.resume(),
  }), []);

  // One player for the whole game. A refreshed token must not build a second one: getOAuthToken asks for it itself.
  useEffect(() => {
    if (!connected || !isPlaybackActive) return;
    let player: WebPlayer | null = null;
    let lastAuthRetry = 0;

    const create = () => {
      if (player) return;
      const created: WebPlayer = new window.Spotify.Player({
        name: "Music Game Player",
        getOAuthToken: async (cb: (token: string) => void) => {
          // The SDK holds on to this for as long as it can, so it gets one with most of the hour left.
          const issued = (await spotifyToken(playerValidity)) ?? (await spotifyToken(callValidity));
          if (issued) {
            sdkTokenExpiresRef.current = issued.expiresAt;
            cb(issued.token);
          }
          else console.error("Nincs érvényes Spotify access token.");
        },
        volume: (readSettings().volume / 100) * 0.8,
      });

      created.addListener("ready", ({ device_id }) => updateDevice(device_id));
      created.addListener("not_ready", () => updateDevice(null));
      for (const event of ["initialization_error", "authentication_error", "account_error", "playback_error"]) {
        created.addListener(event, (error) => console.error(`Spotify ${event}:`, error.message));
      }

      // An expired token kills the connection unless the player is connected again.
      created.addListener("authentication_error", () => {
        if (Date.now() - lastAuthRetry < 30_000) return;
        lastAuthRetry = Date.now();
        void reconnect();
      });

      player = playerRef.current = created;
      void created.connect();
    };

    // Coming back to the tab or regaining the network: connect again if the device was lost meanwhile.
    const revive = () => {
      if (document.visibilityState === "visible" && !deviceRef.current) void reconnect();
    };
    document.addEventListener("visibilitychange", revive);
    window.addEventListener("online", revive);

    window.onSpotifyWebPlaybackSDKReady = create;
    if (window.Spotify) create();
    else if (!document.getElementById("spotify-player-sdk")) {
      const script = document.createElement("script");
      script.id = "spotify-player-sdk";
      script.src = "https://sdk.scdn.co/spotify-player.js";
      script.async = true;
      script.onerror = () => script.remove();
      document.body.appendChild(script);
    }

    return () => {
      document.removeEventListener("visibilitychange", revive);
      window.removeEventListener("online", revive);
      window.onSpotifyWebPlaybackSDKReady = () => {};
      player?.disconnect();
      playerRef.current = null;
      sdkTokenExpiresRef.current = 0;
      updateDevice(null);
    };
  }, [connected, isPlaybackActive, reconnect, updateDevice]);

  const value = useMemo(() => ({ deviceId, play, togglePlayback, seekBy, unlock, isPlaying }), [deviceId, play, togglePlayback, seekBy, unlock, isPlaying]);
  return <SpotifyPlayerContext.Provider value={value}>{children}</SpotifyPlayerContext.Provider>;
};

export const useSpotify = () => useContext(SpotifyPlayerContext)!;
