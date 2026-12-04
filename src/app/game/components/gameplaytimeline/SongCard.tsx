import Disc from "@/components/Disc";
import { CountUp } from "@/components/ui/stat-tile";
import { Song } from "@/lib/store/gameSlice";
import { Music2, Sparkles } from "lucide-react";

interface SongCardProps {
  song: Song;
}

/** Warm tinted-gradient body -- fully opaque, no glow/shine highlight. */
const CARD_BG =
  "bg-[linear-gradient(165deg,color-mix(in_oklch,var(--primary),var(--background)_85%),var(--background)_50%)] border-[color-mix(in_oklch,var(--primary),transparent_50%)]";

const BAR = <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-primary via-secondary to-accent" />;

export default function SongCard({ song }: SongCardProps) {
  const { year, artist, title } = song;

  return (
    <div
      className={`relative flex w-full max-w-xs flex-col items-center gap-1 overflow-hidden rounded-xl border-2 ${CARD_BG} p-3 pt-4 text-center sm:p-6 sm:pt-8 shadow-press-xl shadow-primary-deep`}
    >
      {BAR}

      <Sparkles aria-hidden className="absolute top-4 left-4 size-4 text-accent/70 animate-twinkle" />
      <Sparkles aria-hidden className="absolute right-5 bottom-5 size-3 text-secondary/70 animate-twinkle [--anim-duration:2.6s] [animation-delay:0.3s]" />
      <Music2 aria-hidden className="absolute top-6 right-6 size-4 text-primary/60 animate-float" />
      <Music2 aria-hidden className="absolute bottom-8 left-6 size-3.5 text-accent/60 animate-float [--anim-duration:2.6s] [animation-delay:0.5s]" />

      {/* A phone has no height to spare for the record above the answer. */}
      <span data-song-disc="" className="relative mb-1 hidden sm:block">
        <Disc size={66} shadow="0 4px 0 0 color-mix(in oklch, var(--primary), black 25%)" />
      </span>

      <span className="relative bg-gradient-to-r from-primary to-secondary bg-clip-text text-4xl font-black sm:text-5xl tracking-tight text-transparent"><CountUp value={year} from={year - 40} /></span>
      <div className="relative flex flex-col gap-0.5">
        <span className="text-base font-bold text-foreground">{artist}</span>
        <span className="text-sm text-muted-foreground">{title}</span>
      </div>
    </div>
  );
}
