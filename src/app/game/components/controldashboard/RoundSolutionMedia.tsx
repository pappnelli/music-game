import SongReportForm from "@/components/SongReportForm";
import ClipPlayer from "@/components/ClipPlayer";
import RevealMemory from "@/components/RevealMemory";
import FlipReveal from "@/components/game-fx/FlipReveal";
import { Card } from "@/components/ui/card";
import type { Song } from "@/lib/store/gameSlice";
import { useAppSelector } from "@/lib/store/hooks";
import { useEdgeFadeStyle } from "@/lib/useEdgeFade";
import { Sparkles, Volume2 } from "lucide-react";
import { useRef } from "react";
import SongCard from "../gameplaytimeline/SongCard";
import RoundWinner from "../statusbar/RoundWinner";
import QRCodeDisplay from "./QRCodeDisplay";
import { useT } from "@/lib/i18n/client";

interface RoundSolutionMediaProps {
  showSolution: boolean;
  currentSong: Song | null;
  /** The current team's color, used to tint the QR panel while it's their turn. */
  teamColor?: string;
}

export default function RoundSolutionMedia({ showSolution, currentSong, teamColor }: RoundSolutionMediaProps) {
  const tx = useT();
  const launch = useAppSelector(s => s.game.launch);

  const spotifyId = currentSong?.spotifyId;
  const ref = useRef<HTMLDivElement>(null);
  const fadeStyle = useEdgeFadeStyle(ref, "y");

  return (
    <Card className="relative min-h-32 flex-1 p-2 tablet-land:h-full tablet-land:p-3 fit:h-full fit:p-4" data-reveal="">
      <div
        ref={ref}
        style={fadeStyle}
        // "safe": a tall answer starts at the top instead of being cut off at both ends.
        className="flex min-h-0 flex-1 flex-col items-center gap-3 [container-type:size] overflow-x-hidden overflow-y-auto px-1 pb-2 text-center [justify-content:safe_center]"
      >
        {!showSolution && currentSong?.audioSrc ? (
          <ClipPlayer key={currentSong.id} src={currentSong.audioSrc} hotkey />
        ) : !showSolution ? (
          <>
            <span className="flex shrink-0 items-center gap-1.5 text-xs font-black tracking-wide text-primary uppercase">
              <Volume2 className="size-4 animate-wiggle [--anim-duration:1.6s]" />
              {tx("Olvasd be a lejátszáshoz")}
            </span>
            <QRCodeDisplay spotifyId={spotifyId} color={teamColor} />
          </>
        ) : (
          currentSong && (
            <>
              <span className="flex shrink-0 items-center gap-1.5 text-xs font-black tracking-wide text-accent uppercase">
                <Sparkles className="size-4" />
                {tx("Megfejtés")}
              </span>
              <FlipReveal><SongCard song={currentSong} /></FlipReveal>
              {currentSong.album && <p className="text-xs font-bold wrap-anywhere">{tx("Album · {0}", { "0": currentSong.album })}</p>}
              {launch && <RevealMemory party key={currentSong.id} id={launch.id} song={currentSong.id} />}
              <RoundWinner />
              {!currentSong.audioSrc && <SongReportForm key={currentSong.id} song={currentSong} />}
            </>
          )
        )}
      </div>

    </Card>
  );
}
