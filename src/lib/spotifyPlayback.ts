"use client";

import { useCallback, useEffect, useRef } from "react";
import { registerMusic } from "./musicHold";
import { useSpotify } from "@/components/SpotifyPlayerProvider";
import { pickDevice, playOnDevice, setDevicePlaying, spotifyDevices, type PlaybackFailure } from "./spotifyConnect";

/** "auto": this browser if it can play, else a Spotify Connect device. "here": this browser only. Anything else is a Connect device id. */
export type PlaybackTarget = "auto" | "here" | (string & {});

export type PlaybackResult =
  /** `device` is the name of the Connect device; absent when it plays in this browser. `playing` false: it is loaded, but the browser wants a tap first. */
  | { ok: true; playing: boolean; device?: string }
  | { ok: false; reason: PlaybackFailure };

/**
 * Plays a Spotify track from this phone or computer without leaving the page. Needs
 * `<SpotifyPlayerProvider active>` (inside `<Providers>`) above it.
 *
 * - `unlock()` must be called in a tap handler before the first `play`, or mobile browsers keep the audio muted.
 * - `play(trackId, target)` starts a track.
 * - `toggle()` pauses or resumes what `play` started; call it from a tap.
 */
export function useSpotifyPlayback() {
  const web = useSpotify();
  const current = useRef<{ trackId: string; playing: boolean; device?: { id: string; name: string } } | null>(null);

  // A song on a Spotify Connect device is paused over the API; the web player registers itself.
  useEffect(() => {
    const set = async (playing: boolean) => {
      const state = current.current;
      if (state?.device && !(await setDevicePlaying(state.device.id, playing))) state.playing = playing;
    };
    return registerMusic({
      sounding: () => current.current?.device ? current.current.playing : null,
      pause: () => set(false),
      resume: () => set(true),
    });
  }, []);

  const play = useCallback(async (trackId: string, target: PlaybackTarget = "auto"): Promise<PlaybackResult> => {
    current.current = null;
    if (target === "auto" || target === "here") {
      const result = await web.play(trackId);
      if (result === "ok") {
        // Spotify accepted the track; whether the browser lets it sound shows a moment later.
        await new Promise(resolve => setTimeout(resolve, 1500));
        const playing = await web.isPlaying().catch(() => false);
        current.current = { trackId, playing };
        return { ok: true, playing };
      }
      if (result === "login") return { ok: false, reason: "login" };
      if (target === "here") return { ok: false, reason: "failed" };
    }

    const devices = await spotifyDevices();
    if (typeof devices === "string") return { ok: false, reason: devices };
    const device = target === "auto"
      ? pickDevice(devices, /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent))
      : devices.find(candidate => candidate.id === target) ?? null;
    if (!device) return { ok: false, reason: "no-device" };
    const failure = await playOnDevice(trackId, device.id);
    if (failure) return { ok: false, reason: failure };
    current.current = { trackId, playing: true, device };
    return { ok: true, playing: true, device: device.name };
  }, [web]);

  const toggle = useCallback(async (): Promise<PlaybackResult> => {
    const state = current.current;
    if (!state) return { ok: false, reason: "failed" };
    if (state.device) {
      const failure = await setDevicePlaying(state.device.id, !state.playing);
      if (failure) return { ok: false, reason: failure };
      state.playing = !state.playing;
      return { ok: true, playing: state.playing, device: state.device.name };
    }
    web.unlock();
    if (!(await web.togglePlayback(state.trackId).catch(() => false))) return play(state.trackId, "here");
    await new Promise(resolve => setTimeout(resolve, 400));
    state.playing = await web.isPlaying().catch(() => !state.playing);
    return { ok: true, playing: state.playing };
  }, [web, play]);

  return { play, toggle, unlock: web.unlock, ready: !!web.deviceId };
}
