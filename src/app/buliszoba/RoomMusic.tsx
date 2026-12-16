"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { signIn } from "next-auth/react";
import { Music2, Pause, Play, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/core";
import type { RoomView } from "@/lib/roomTypes";
import { useSettings } from "@/lib/settings";
import { registerMusic } from "@/lib/musicHold";
import { useSpotifyConnection } from "@/lib/spotifyConnection";
import { useSpotifyPlayback, type PlaybackResult } from "@/lib/spotifyPlayback";
import QRCodeDisplay from "../game/components/controldashboard/QRCodeDisplay";

const failures = {
  login: msg("A Spotify-bejelentkezés lejárt. Csatlakoztasd újra."),
  premium: msg("A lejátszáshoz Spotify Premium-előfizetés kell."),
  "no-device": msg("Nincs elérhető Spotify-eszköz. Nyisd meg a Spotify appot ezen a telefonon, majd próbáld újra."),
  failed: msg("A zene nem indult el. Próbáld újra."),
};
type Failure = keyof typeof failures;
type State = { kind: "loading" | "playing" | "paused" } | { kind: "error"; reason: Failure };

const stateOf = (result: PlaybackResult): State =>
  !result.ok ? { kind: "error", reason: result.reason } : { kind: result.playing ? "playing" : "paused" };

/**
 * The round's song on this device. It starts by itself when the round changes and keeps playing
 * through the reveal; a browser that wants a tap first gets a play button instead.
 */
export default function RoomMusic({ playback, color, qr }: {
  playback: NonNullable<RoomView["playback"]>;
  color?: string;
  /** Also offer the QR code of the song: the shared display's way without Spotify. */
  qr?: boolean;
}) {
  const tx = useT();
  const { volume } = useSettings();
  const clip = playback.audioSrc;
  const { connected, loading } = useSpotifyConnection(!clip);
  const { play, toggle, unlock } = useSpotifyPlayback();
  const audio = useRef<HTMLAudioElement>(null);
  const [state, setState] = useState<State>({ kind: "loading" });
  const [code, setCode] = useState(false);
  const trackId = clip ? undefined : playback.spotifyId?.split("/").pop()?.split("?")[0];
  const run = useRef(0);

  // The hook's callbacks change while the web player connects; only a new song is a reason to start again.
  const controls = useRef({ play, toggle, unlock });
  useEffect(() => { controls.current = { play, toggle, unlock }; });

  const start = useCallback(async () => {
    const mine = ++run.current;
    setState({ kind: "loading" });
    let next: State;
    if (clip) {
      const player = audio.current;
      if (!player) return;
      player.currentTime = 0;
      next = { kind: await player.play().then(() => true, () => false) ? "playing" : "paused" };
    } else if (trackId) next = stateOf(await controls.current.play(trackId));
    else return;
    if (mine === run.current) setState(next);
  }, [clip, trackId]);

  const ready = clip ? true : !!trackId && connected;
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => void start(), 0);
    // `run` is a counter, not a node: the cleanup must see its latest value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return () => { clearTimeout(timer); run.current++; };
  }, [ready, start]);

  // Mobile browsers only let audio start that a tap has unlocked, and any tap on the page will do.
  useEffect(() => {
    const tap = () => controls.current.unlock();
    document.addEventListener("pointerdown", tap);
    return () => document.removeEventListener("pointerdown", tap);
  }, []);

  useEffect(() => {
    if (audio.current) audio.current.volume = volume / 100;
  }, [volume, clip]);

  useEffect(() => {
    if (!clip) return;
    return registerMusic({
      sounding: () => !!audio.current && !audio.current.paused && !audio.current.ended,
      pause: () => audio.current?.pause(),
      resume: () => audio.current?.play(),
    });
  }, [clip]);

  async function press() {
    controls.current.unlock();
    if (clip) {
      const player = audio.current;
      if (!player) return;
      if (player.paused) setState({ kind: await player.play().then(() => true, () => false) ? "playing" : "paused" });
      else { player.pause(); setState({ kind: "paused" }); }
    } else if (state.kind === "error") await start();
    else setState(stateOf(await controls.current.toggle()));
  }

  if (!clip && !trackId) return <p className="text-sm font-semibold">{tx("Ehhez a dalhoz nincs lejátszási link.")}</p>;

  const connect = () => void signIn("spotify", { callbackUrl: location.pathname });
  return (
    <div data-testid="room-music" data-music-state={state.kind} className="flex w-full min-w-0 flex-col items-center gap-2 text-center">
      {clip && <audio ref={audio} src={clip} preload="auto" onEnded={() => setState({ kind: "paused" })} />}
      {ready ? <>
        <Button size="lg" variant={state.kind === "playing" ? "outline" : "default"} disabled={state.kind === "loading"} onClick={() => void press()}>
          {state.kind === "playing" ? <Pause aria-hidden /> : <Play aria-hidden />}
          {state.kind === "loading" ? tx("A zene indul…") : state.kind === "playing" ? tx("Zene megállítása") : tx("Zene lejátszása")}
        </Button>
        {state.kind === "error" && <p role="alert" className="max-w-prose text-sm font-bold">{tx(failures[state.reason])}</p>}
        {state.kind === "error" && state.reason === "login" && <Button variant="secondary" onClick={connect}>{tx("Spotify újracsatlakoztatása")}</Button>}
      </> : loading ? <p role="status" className="text-sm font-semibold">{tx("Betöltés…")}</p> : <>
        <Button variant="secondary" onClick={connect}><Music2 aria-hidden />{tx("Spotify csatlakoztatása")}</Button>
        <p className="max-w-prose text-xs font-semibold text-muted-foreground">{tx("Csatlakoztasd a Spotifyt (Premium), és a dalok maguktól szólnak ezen az eszközön.")}</p>
      </>}
      {qr && trackId && (connected && !code
        ? <Button size="sm" variant="ghost" onClick={() => setCode(true)}><QrCode aria-hidden />{tx("QR-kód mutatása")}</Button>
        : <QRCodeDisplay spotifyId={playback.spotifyId} color={color} />)}
    </div>
  );
}
