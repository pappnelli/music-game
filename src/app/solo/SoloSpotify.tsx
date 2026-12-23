"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";
import { signIn } from "next-auth/react";
import { Music2, Pause, Play } from "lucide-react";
import { SeekBar } from "@/components/game-fx/SeekBar";
import { useSpotify, useSpotifyProgress } from "@/components/SpotifyPlayerProvider";
import { Button } from "@/components/ui/button";
import { useSpotifyConnection } from "@/lib/spotifyConnection";
import { useT } from "@/lib/i18n/client";

/** Silences the song when the round moves on to another one, ends or is left. */
export function PauseAfter({ trackId }: { trackId: string | null }) {
  const { pause } = useSpotify();
  useEffect(() => (trackId ? pause : undefined), [trackId, pause]);
  return null;
}

/**
 * The round's Spotify song, played in this browser the same way as in the party game. `startedRef` outlives the
 * question card, so the reveal does not start the song over.
 */
export default function SoloSpotify({ trackId, startedRef, returnTo = "/solo", canSwap = true }: {
  trackId: string;
  startedRef: RefObject<string | null>;
  /** Where connecting a Spotify account comes back to. */
  returnTo?: string;
  canSwap?: boolean;
}) {
  const tx = useT();
  const { connected, loading } = useSpotifyConnection();
  const { deviceId, play, togglePlayback, unlock } = useSpotify();
  const { position, duration, paused, seek } = useSpotifyProgress(trackId);
  const [failure, setFailure] = useState<"failed" | "login" | null>(null);
  const [starting, setStarting] = useState(false);

  const start = useCallback(async () => {
    startedRef.current = trackId;
    setStarting(true);
    const result = await play(trackId);
    setStarting(false);
    setFailure(result === "ok" ? null : result);
  }, [play, startedRef, trackId]);

  // Each song starts by itself once. A reconnect or token refresh must not restart it.
  useEffect(() => {
    if (!deviceId || startedRef.current === trackId) return;
    const timer = setTimeout(() => void start(), 0);
    return () => clearTimeout(timer);
  }, [deviceId, start, startedRef, trackId]);

  async function press() {
    unlock();
    if (!(await togglePlayback(trackId).catch(() => false))) await start();
  }

  const connect = () => void signIn("spotify", { callbackUrl: returnTo });

  if (!connected) return loading ? <p role="status" className="text-sm font-semibold">{tx("Betöltés…")}</p> : (
    <>
      <Button variant="secondary" onClick={connect}><Music2 aria-hidden />{tx("Spotify csatlakoztatása")}</Button>
      <Button asChild variant="outline"><a href={`https://open.spotify.com/track/${trackId}`} target="_blank" rel="noopener noreferrer">{tx("Meghallgatom a Spotify-on")}</a></Button>
    </>
  );

  const playing = duration > 0 && !paused;
  return (
    <div className="flex w-full min-w-0 flex-col items-center gap-3">
      <Button disabled={starting} onClick={() => void press()}>
        {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
        {starting ? tx("A zene indul…") : playing ? tx("Zene megállítása") : tx("Zene lejátszása")}
      </Button>
      <SeekBar position={position} duration={duration} onSeek={ms => void seek(ms)} />
      {failure === "failed" && <p role="alert" className="text-sm font-bold">{canSwap ? tx("A hang nem indult el. Próbáld újra, vagy válaszd a dalcserét.") : tx("A hang nem indult el. Próbáld újra.")}</p>}
      {failure === "login" && (
        <div className="flex flex-col items-start gap-2">
          <p role="alert" className="text-sm font-bold">{tx("A Spotify-bejelentkezés lejárt. Csatlakoztasd újra.")}</p>
          <Button variant="secondary" onClick={connect}>{tx("Spotify újracsatlakoztatása")}</Button>
        </div>
      )}
    </div>
  );
}
