"use client";

import { useEffect, useRef, useState } from "react";
import { AudioSeekBar } from "@/components/game-fx/SeekBar";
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
    <div className="flex w-full max-w-md flex-col items-center gap-2">
      <audio ref={audio} src={src} preload="none" onError={() => setFailed(true)} />
      <Button onClick={() => void play()}>{failed ? tx("Lejátszás újrapróbálása") : tx("Részlet lejátszása")}</Button>
      <AudioSeekBar audio={audio} />
      {failed && <p role="alert" className="text-sm">
        {canSwap ? tx("A hang lejátszása megszakadt. Próbáld újra, vagy cseréld le a dalt.") : tx("A hang lejátszása megszakadt. Próbáld újra.")}
      </p>}
    </div>
  );
}
