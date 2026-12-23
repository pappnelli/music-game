import Disc from "@/components/Disc";
import { CountUp } from "@/components/ui/stat-tile";
import { Song } from "@/lib/store/gameSlice";
import { Music2, Sparkles } from "lucide-react";
import { useDisplayPrefs } from "../displayPrefs";
import PopularityMeter from "./PopularityMeter";

interface SongCardProps {
  song: Song;
}

/** The answer column is a size container: when it is short (TV mode, a low window) the card gives up
 * its record and padding instead of making the column scroll. */
const SHORT_PAD = "sm:[@container(max-height:34rem)]:p-3! sm:[@container(max-height:34rem)]:pt-4! sm:[@container(max-height:34rem)]:max-w-sm!";

export default function SongCard({ song }: SongCardProps) {
  const { year, artist, title, popularity } = song;
  const prefs = useDisplayPrefs();

  return (
    <div
      className={`relative flex w-full max-w-xs flex-col items-center gap-1 overflow-hidden rounded-xl border-2 border-rim bg-candy p-3 pt-4 text-center text-candy-ink sm:p-6 sm:pt-8 shadow-press-xl ${SHORT_PAD}`}
    >
      <Sparkles aria-hidden className="absolute top-4 left-4 size-4 text-candy-ink/40 animate-twinkle max-sm:hidden" />
      <Sparkles aria-hidden className="absolute right-5 bottom-5 size-3 text-candy-ink/40 animate-twinkle [--anim-duration:2.6s] [animation-delay:0.3s] max-sm:hidden" />
      <Music2 aria-hidden className="absolute top-6 right-6 size-4 text-candy-ink/40 animate-float max-sm:hidden" />
      <Music2 aria-hidden className="absolute bottom-8 left-6 size-3.5 text-candy-ink/40 animate-float [--anim-duration:2.6s] [animation-delay:0.5s] max-sm:hidden" />

      {/* A phone has no height to spare for the record above the answer. */}
      <span data-song-disc="" className="relative mb-1 hidden sm:block [@container(max-height:34rem)]:hidden!">
        <Disc size={66} />
      </span>

      <span className="relative font-display text-4xl font-black sm:text-5xl [@container(max-height:34rem)]:text-4xl! tracking-tight"><CountUp value={year} from={year - 40} /></span>
      <div className="relative flex w-full flex-col gap-0.5 wrap-anywhere">
        <span className="text-base font-bold">{artist}</span>
        <span className="text-sm font-semibold">{title}</span>
      </div>
      {prefs.popularity && popularity !== undefined && <PopularityMeter popularity={popularity} />}
    </div>
  );
}
