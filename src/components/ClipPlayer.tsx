"use client";

import { useEffect, useRef, useState } from "react";
import { FastForward, Rewind } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";
import { useSettings } from "@/lib/settings";
import { togglePlaybackEvent } from "@/lib/shortcuts";
import { registerMusic } from "@/lib/musicHold";

export default function ClipPlayer({ src, canSwap = true, hotkey = false }: {
  src: string; canSwap?: boolean;
  /** Reacts to the play/pause keyboard shortcut of the party screen. */
  hotkey?: boolean;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [failed, setFailed] = useState(false);
  const tx = useT();

  const { volume } = useSettings();
  useEffect(() => {
    if (audio.current) audio.current.volume = volume / 100;
  }, [volume]);

  useEffect(() => registerMusic({
    sounding: () => !!audio.current && !audio.current.paused && !audio.current.ended,
    pause: () => audio.current?.pause(),
    resume: () => audio.current?.play(),
  }), []);

  async function play(fromStart = true) {
    const player = audio.current;
    if (!player) return;
    setFailed(false);
    try {
      if (player.error) player.load();
      if (fromStart) player.currentTime = 0;
      await player.play();
    } catch {
      if (audio.current === player) setFailed(true);
    }
  }

  function seek(seconds: number) {
    const player = audio.current;
    if (!player || !Number.isFinite(player.duration)) return;
    player.currentTime = Math.max(0, Math.min(player.duration, player.currentTime + seconds));
  }

  useEffect(() => {
    if (!hotkey) return;
    function toggle() {
      const player = audio.current;
      if (!player) return;
      // Resumes where it was paused; a finished clip starts over on its own.
      if (player.paused) void play(false);
      else player.pause();
    }
    window.addEventListener(togglePlaybackEvent, toggle);
    return () => window.removeEventListener(togglePlaybackEvent, toggle);
  }, [hotkey]);

  return (
    <div className="flex flex-col items-start gap-2">
      <audio ref={audio} src={src} preload="none" onError={() => setFailed(true)} />
      <Button onClick={() => void play()}>{failed ? tx("Lejátszás újrapróbálása") : tx("Részlet lejátszása")}</Button>
      <div role="group" aria-label={tx("Tekerés a dalban")} className="flex gap-2">
        {[-5, 5].map((seconds) => (
          <Button key={seconds} type="button" variant="outline" size="sm" className="gap-1 tabular-nums"
            aria-label={seconds < 0 ? tx("{0} másodperc vissza", { "0": -seconds }) : tx("{0} másodperc előre", { "0": seconds })}
            onClick={() => seek(seconds)}>
            {seconds < 0 ? <Rewind /> : null}{Math.abs(seconds)}{seconds > 0 ? <FastForward /> : null}
          </Button>
        ))}
      </div>
      {failed && <p role="alert" className="text-sm">
        {canSwap ? tx("A hang lejátszása megszakadt. Próbáld újra, vagy cseréld le a dalt.") : tx("A hang lejátszása megszakadt. Próbáld újra.")}
      </p>}
    </div>
  );
}
