"use client";

import { useSpotify } from "@/components/SpotifyPlayerProvider";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";
import { useT } from "@/lib/i18n/client";
import { FastForward, Rewind } from "lucide-react";

/** Jumps inside the Spotify track that plays in this browser. Stays up after the reveal too. */
export default function SeekControls({ trackId }: { trackId: string }) {
  const tx = useT();
  const { seekBy } = useSpotify();

  async function seek(seconds: number) {
    if (!(await seekBy(trackId, seconds).catch(() => false))) toast(tx("Tekerni akkor lehet, ha ez a dal itt szól. Indítsd el a lejátszást."));
  }

  return (
    <div role="group" aria-label={tx("Tekerés a dalban")} className="grid w-full max-w-sm shrink-0 grid-cols-4 gap-2 pb-1">
      {[-30, -15, 15, 30].map((seconds) => (
        <Button key={seconds} type="button" variant="outline" size="sm" className="min-w-0 gap-1 px-1 tabular-nums"
          aria-label={seconds < 0 ? tx("{0} másodperc vissza", { "0": -seconds }) : tx("{0} másodperc előre", { "0": seconds })}
          onClick={() => void seek(seconds)}>
          {seconds < 0 ? <Rewind /> : null}{Math.abs(seconds)}{seconds > 0 ? <FastForward /> : null}
        </Button>
      ))}
    </div>
  );
}
