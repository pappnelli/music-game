"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { FastForward, Rewind } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { toast } from "@/components/ui/use-toast";
import { useT } from "@/lib/i18n/client";
import { spotifyToken } from "@/lib/spotifyConnection";

const STEP_MS = 15_000;

function clock(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

interface SeekBarProps {
  position: number;
  /** 0 while the length is not known (nothing loaded yet): the bar shows but cannot be dragged. */
  duration: number;
  onSeek: (ms: number) => void;
  /** ±15 s, where it can be done without knowing the position. Defaults to `onSeek`. */
  onStep?: (ms: number) => void;
}

/** A draggable progress bar between two ±15 s buttons. Knows nothing about what is playing. */
export function SeekBar({ position, duration, onSeek, onStep }: SeekBarProps) {
  const tx = useT();
  // While the thumb is held it follows the finger; the player jumps once, on release.
  const [held, setHeld] = useState<number | null>(null);
  const shown = Math.min(held ?? position, duration || Infinity);
  function step(delta: number) {
    if (onStep) onStep(delta);
    else onSeek(Math.max(0, Math.min(duration || Infinity, position + delta)));
  }

  return (
    <div role="group" aria-label={tx("Tekerés a dalban")} data-seek-bar="" className="flex w-full max-w-md shrink-0 items-center gap-2 pb-1">
      <Button type="button" variant="outline" size="sm" className="h-11 shrink-0 gap-1 px-2 tabular-nums" aria-label={tx("{0} másodperc vissza", { "0": 15 })} onClick={() => step(-STEP_MS)}>
        <Rewind />15
      </Button>
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Keys belong to the slider here, not to the game's shortcuts. */}
        <div onKeyDown={(event) => event.stopPropagation()} className="px-1">
          <Slider value={[duration ? shown : 0]} min={0} max={duration || 1} step={500} disabled={!duration}
            labels={[tx("Pozíció a dalban")]} format={clock}
            onValueChange={([ms]) => setHeld(ms)}
            onValueCommit={([ms]) => { setHeld(null); onSeek(ms); }} />
        </div>
        <span aria-hidden className="-mt-1 flex justify-between text-[0.7rem] leading-none font-bold text-muted-foreground tabular-nums">
          <span>{clock(duration ? shown : 0)}</span>
          <span>{duration ? clock(duration) : "–:––"}</span>
        </span>
      </div>
      <Button type="button" variant="outline" size="sm" className="h-11 shrink-0 gap-1 px-2 tabular-nums" aria-label={tx("{0} másodperc előre", { "0": 15 })} onClick={() => step(STEP_MS)}>
        15<FastForward />
      </Button>
    </div>
  );
}

/** A `SeekBar` bound to an `<audio>` element. */
export function AudioSeekBar({ audio }: { audio: RefObject<HTMLAudioElement | null> }) {
  const [state, setState] = useState({ position: 0, duration: 0 });
  useEffect(() => {
    const player = audio.current;
    if (!player) return;
    const update = () => setState({ position: player.currentTime * 1000, duration: Number.isFinite(player.duration) ? player.duration * 1000 : 0 });
    const events = ["loadedmetadata", "durationchange", "timeupdate", "seeked", "emptied"];
    events.forEach((name) => player.addEventListener(name, update));
    // The clip is loaded on first play; its length is wanted before that, for the bar.
    if (player.readyState === 0 && player.preload === "none") { player.preload = "metadata"; player.load(); }
    update();
    return () => events.forEach((name) => player.removeEventListener(name, update));
  }, [audio]);

  return <SeekBar {...state} onSeek={(ms) => {
    const player = audio.current;
    if (!player || !Number.isFinite(player.duration)) return;
    player.currentTime = Math.max(0, Math.min(player.duration, ms / 1000));
    setState((now) => ({ ...now, position: player.currentTime * 1000 }));
  }} />;
}

interface PlayerState {
  is_playing: boolean;
  progress_ms: number | null;
  item: { id: string; duration_ms: number; linked_from?: { id?: string } } | null;
}

async function spotifyCall(path: string, method = "GET") {
  const issued = await spotifyToken().catch(() => null);
  if (!issued) return null;
  return fetch(`https://api.spotify.com/v1/me/player${path}`, { method, headers: { Authorization: `Bearer ${issued.token}` } }).catch(() => null);
}

/**
 * A `SeekBar` for a Spotify track on whichever device plays it, through the Web API. A page with
 * `SpotifyPlayerProvider` uses `SeekBar` with `useSpotifyProgress` instead.
 */
export function SpotifySeekBar({ trackId }: { trackId: string }) {
  const tx = useT();
  const [state, setState] = useState({ position: 0, duration: 0, playing: false });
  const last = useRef(state);
  useEffect(() => { last.current = state; }, [state]);
  // An answer that was asked for before the latest jump must not move the thumb back.
  const jumpedAt = useRef(0);

  const refresh = useCallback(async () => {
    const asked = Date.now();
    const response = await spotifyCall("");
    if (!response?.ok || response.status === 204) return null;
    const data = (await response.json().catch(() => null)) as PlayerState | null;
    if (!data?.item || (data.item.id !== trackId && data.item.linked_from?.id !== trackId)) return null;
    const next = { position: data.progress_ms ?? 0, duration: data.item.duration_ms, playing: data.is_playing };
    if (asked > jumpedAt.current + 800) setState(next);
    return next;
  }, [trackId]);

  useEffect(() => {
    setState({ position: 0, duration: 0, playing: false });
    void refresh();
    const poll = window.setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 4000);
    const tick = window.setInterval(() => {
      setState((now) => (now.playing && now.duration ? { ...now, position: Math.min(now.duration, now.position + 500) } : now));
    }, 500);
    return () => { window.clearInterval(poll); window.clearInterval(tick); };
  }, [refresh]);

  const failed = () => toast(tx("Tekerni akkor lehet, ha ez a dal itt szól. Indítsd el a lejátszást."));

  async function seek(ms: number) {
    // Stops just short of the end, so that jumping forward never skips to another song.
    const target = Math.round(Math.max(0, Math.min((last.current.duration || Infinity) - 1000, ms)));
    jumpedAt.current = Date.now();
    setState((now) => ({ ...now, position: target }));
    const response = await spotifyCall(`/seek?position_ms=${target}`, "PUT");
    if (!response?.ok) failed();
  }

  async function step(delta: number) {
    const now = await refresh();
    if (!now) return failed();
    await seek(now.position + delta);
  }

  return <SeekBar position={state.position} duration={state.duration} onSeek={(ms) => void seek(ms)} onStep={(ms) => void step(ms)} />;
}
