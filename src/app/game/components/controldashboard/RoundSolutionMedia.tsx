import SongReportForm from "@/components/SongReportForm";
import ClipPlayer from "@/components/ClipPlayer";
import RevealMemory from "@/components/RevealMemory";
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
    <Card className="relative h-full min-h-0 p-4">
      <div
        ref={ref}
        style={fadeStyle}
        className="flex h-full min-h-0 flex-col items-center justify-center gap-3 overflow-y-auto text-center overflow-x-hidden"
      >
        {!showSolution && currentSong?.audioSrc ? (
          <ClipPlayer key={currentSong.id} src={currentSong.audioSrc} hotkey />
        ) : !showSolution ? (
          <>
            <span className="flex shrink-0 items-center gap-1.5 text-xs font-black tracking-wide text-primary uppercase">
              <Volume2 className="size-4 [animation:wiggle_1.6s_ease-in-out_infinite]" />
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
              <SongCard song={currentSong} />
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
