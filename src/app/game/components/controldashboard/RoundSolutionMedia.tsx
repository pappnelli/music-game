import SongReportForm from "@/components/SongReportForm";
import ClipPlayer from "@/components/ClipPlayer";
import RevealMemory from "@/components/RevealMemory";
import FlipReveal from "@/components/game-fx/FlipReveal";
import Disc from "@/components/Disc";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Song } from "@/lib/store/gameSlice";
import { useAppSelector } from "@/lib/store/hooks";
import { useEdgeFadeStyle } from "@/lib/useEdgeFade";
import { cn } from "@/lib/utils";
import { QrCode, Sparkles, Volume2 } from "lucide-react";
import { useRef, useState } from "react";
import { setDisplayPrefs, useDisplayPrefs } from "../displayPrefs";
import SongCard from "../gameplaytimeline/SongCard";
import RoundWinner from "../statusbar/RoundWinner";
import AdminSongDialog from "./AdminSongDialog";
import RoundFixes from "./RoundFixes";
import QRCodeDisplay from "./QRCodeDisplay";
import SeekControls from "./SeekControls";
import { useT } from "@/lib/i18n/client";

const EQUALIZER = Array.from({ length: 14 }, (_, index) => ["bg-[#ffb38a]", "bg-[#ff7ac6]", "bg-[#c98bff]", "bg-[#8fa2ff]", "bg-[#7ae0e0]"][index % 5]);

interface RoundSolutionMediaProps {
  showSolution: boolean;
  currentSong: Song | null;
  /** The current team's color, used to tint the QR panel while it's their turn. */
  teamColor?: string;
}

export default function RoundSolutionMedia({ showSolution, currentSong, teamColor }: RoundSolutionMediaProps) {
  const tx = useT();
  const launch = useAppSelector(s => s.game.launch);
  const musicMode = useAppSelector(s => s.game.musicMode);
  const prefs = useDisplayPrefs();
  // With scan codes as the way to play, hiding the code is for this visit only.
  const [qrHidden, setQrHidden] = useState(false);

  const spotifyId = currentSong?.spotifyId;
  const trackId = musicMode === "spotify" ? spotifyId?.split("/").pop()?.split("?")[0] : undefined;
  const ref = useRef<HTMLDivElement>(null);
  const fadeStyle = useEdgeFadeStyle(ref, "y");

  const qrShown = musicMode === "spotify" ? prefs.qrWhilePlaying || !trackId : !qrHidden;
  const toggleQr = () => (musicMode === "spotify" ? setDisplayPrefs({ qrWhilePlaying: !qrShown }) : setQrHidden(qrShown));
  const qrToggle = (
    <Button type="button" variant="ghost" size="sm" aria-pressed={qrShown} onClick={toggleQr}>
      <QrCode />{qrShown ? tx("QR-kód elrejtése") : tx("QR-kód mutatása")}
    </Button>
  );

  return (
    <Card className="relative flex-1 p-2 sm:min-h-32 tablet-land:h-full tablet-land:p-3 fit:h-full fit:p-4" data-reveal="">
      <div
        ref={ref}
        style={fadeStyle}
        // "safe": a tall answer starts at the top instead of being cut off at both ends. A phone
        // lets the card grow with what is in it; the page scrolls.
        className="flex min-h-0 flex-1 flex-col items-center gap-3 overflow-x-hidden px-1 pb-2 text-center [justify-content:safe_center] max-sm:gap-2 sm:overflow-y-auto sm:[container-type:size]"
      >
        {!showSolution && currentSong?.audioSrc ? (
          <>
            <ClipPlayer key={currentSong.id} src={currentSong.audioSrc} hotkey />
            <SongReportForm key={`report-${currentSong.id}`} song={currentSong} hidden />
          </>
        ) : !showSolution ? (
          <>
            {qrShown ? (
              // A phone has the width for the words and the code next to each other.
              <div className="contents max-sm:flex max-sm:w-full max-sm:items-center max-sm:gap-3">
                <div className="contents max-sm:flex max-sm:min-w-0 max-sm:flex-1 max-sm:flex-col max-sm:items-center max-sm:gap-2">
                  <span className="flex shrink-0 items-center gap-1.5 text-xs font-black tracking-wide text-primary uppercase max-sm:flex-col">
                    <Volume2 className="size-4 animate-wiggle [--anim-duration:1.6s]" />
                    {tx("Olvasd be a lejátszáshoz")}
                  </span>
                  <span className="sm:hidden">{qrToggle}</span>
                </div>
                <div className="contents max-sm:flex max-sm:w-[9.5rem] max-sm:shrink-0 max-sm:justify-center">
                  <QRCodeDisplay spotifyId={spotifyId} color={teamColor} />
                </div>
              </div>
            ) : (
              <div className="flex shrink-0 flex-col items-center gap-3">
                <Disc size={132} spin={musicMode === "spotify"} spinDuration="5s" colorA={teamColor} />
                {musicMode === "spotify" && <span aria-hidden className="flex h-8 items-end gap-1">
                  {EQUALIZER.map((color, index) => (
                    <span key={index} className={cn("h-full w-1.5 origin-bottom rounded-full animate-equalize", color)} style={{ animationDelay: `${index * 90}ms`, animationDuration: `${600 + (index % 4) * 150}ms` }} />
                  ))}
                </span>}
                <span className="font-black">
                  {musicMode === "spotify" ? tx("Szól a dal…") : tx("A QR-kód el van rejtve")}
                </span>
              </div>
            )}
            {trackId && <SeekControls trackId={trackId} />}
            <div className="flex shrink-0 flex-wrap items-center justify-center gap-1">
              <span className={qrShown ? "max-sm:hidden" : undefined}>{qrToggle}</span>
              {currentSong && <SongReportForm key={`report-${currentSong.id}`} song={currentSong} hidden />}
            </div>
          </>
        ) : (
          currentSong && (
            <>
              <span className="flex shrink-0 items-center gap-1.5 text-xs font-black tracking-wide text-accent uppercase">
                <Sparkles className="size-4" />
                {tx("Megfejtés")}
              </span>
              {/* Song and winner share a row on a phone. */}
              <div className="contents max-sm:grid max-sm:w-full max-sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] max-sm:items-center max-sm:gap-2 max-sm:pb-2">
                <FlipReveal><SongCard song={currentSong} /></FlipReveal>
                <RoundWinner />
              </div>
              {trackId && <SeekControls trackId={trackId} />}
              {currentSong.audioSrc && <ClipPlayer key={`after-${currentSong.id}`} src={currentSong.audioSrc} canSwap={false} />}
              <RoundFixes key={`fix-${currentSong.id}`} song={currentSong} />
              {currentSong.album && <p className="text-xs font-bold wrap-anywhere">{tx("Album · {0}", { "0": currentSong.album })}</p>}
              {launch && <RevealMemory party key={currentSong.id} id={launch.id} song={currentSong.id} />}
              <div className="flex shrink-0 flex-wrap items-center justify-center gap-1">
                {!currentSong.audioSrc && <AdminSongDialog key={`admin-${currentSong.id}`} song={currentSong} />}
                <SongReportForm key={currentSong.id} song={currentSong} />
              </div>
            </>
          )
        )}
      </div>

    </Card>
  );
}
