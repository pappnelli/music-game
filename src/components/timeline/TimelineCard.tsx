"use client";

import Disc from "@/components/Disc";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export interface TimelineEntry {
  id: string;
  year: number;
  artist?: string;
  title?: string;
  /** Shown where there is no song to name, e.g. a starting year. */
  note?: string;
  origin?: "start" | "stolen";
}

/** The candy faces cards take in turn along the row. */
const faces = [
  "bg-candy-cool",
  "bg-[linear-gradient(150deg,#ffe08a,#ffb38a_55%,#ff8fc4)]",
  "bg-[linear-gradient(150deg,#7ae0e0,#a9e8b8)]",
];

/** The mark on top of a card tells quietly how it was got: a grip, or stripes on a stolen one. */
const grip = "top-1.5 left-1/2 h-1 w-6 -translate-x-1/2 rounded-full bg-candy-ink/35";
const strips = {
  earned: grip,
  start: grip,
  stolen: "inset-x-0 top-0 h-1.5 bg-[repeating-linear-gradient(135deg,var(--candy-ink)_0_5px,transparent_5px_10px)]",
};

/** A card of the one-row timeline. Tapping or hovering shows the whole text. */
export default function TimelineCard({ card, size, enlarge, delay, tone = 0 }: { card: TimelineEntry; size: "board" | "mini"; enlarge?: boolean; delay?: number; tone?: number }) {
  const tx = useT();
  const { year, artist, title, note, origin } = card;
  const originName = origin === "start" ? tx("Kezdőkártya") : origin === "stolen" ? tx("Lopott kártya") : undefined;
  const full = [artist, title].filter(Boolean).join(" – ");
  const board = size === "board";

  // A button only where asked: in a guessing row the places are the only buttons.
  const Tag = enlarge && full ? "button" : "div";

  const body = (
    <Tag type={Tag === "button" ? "button" : undefined}
      aria-label={Tag === "button" ? tx("{0} – {1}, részletek", { "0": artist ?? "", "1": title ?? "" }) + ` · ${year}` + (originName ? ` · ${originName}` : "") : undefined}
      data-timeline-key={`card-${card.id}`} title={[full || note, originName].filter(Boolean).join(" · ") || undefined} style={delay ? { animationDelay: `${delay}ms` } : undefined}
      className={cn("relative z-1 flex w-0 flex-1 animate-pop-in flex-col items-center justify-center overflow-hidden rounded-lg border-2 border-rim text-center text-candy-ink outline-none focus-visible:ring-3 focus-visible:ring-ring", faces[tone % faces.length],
        board
          ? "max-w-40 min-w-22 gap-1 px-1 pt-2.5 pb-1.5 shadow-press-md short:gap-0.5"
          : "@container max-w-30 min-w-14 gap-0.5 px-1 pt-1.5 pb-0.5 shadow-press-sm",
        full && "cursor-zoom-in")}>
      <span aria-hidden className={cn("absolute", strips[origin ?? "earned"])} />
      <span className={cn("leading-none font-black tabular-nums", board ? "text-xl" : "text-sm")}>{year}</span>
      {(artist || title) && (
        <>
          {artist && <span className={cn("w-full leading-tight font-bold wrap-anywhere",
            board ? "line-clamp-2 text-xs short:line-clamp-1" : "hidden truncate text-[0.7rem] @min-[4.75rem]:block")}>{artist}</span>}
          {title && <span className={cn("w-full leading-tight wrap-anywhere",
            board ? "line-clamp-2 text-xs short:line-clamp-1" : "hidden truncate text-[0.7rem] @min-[6rem]:block")}>{title}</span>}
        </>
      )}
      {!full && board && (
        <>
          <Disc size={26} />
          {note && <span className="line-clamp-2 text-xs leading-tight font-bold">{note}</span>}
        </>
      )}
    </Tag>
  );

  if (!full) return body;

  return (
    <Popover>
      <PopoverTrigger asChild>{body}</PopoverTrigger>
      <PopoverContent align="center" sideOffset={8} className="w-auto max-w-72 gap-1 p-3 text-center">
        <p className="text-2xl font-black text-foreground">{year}</p>
        <p className="font-bold wrap-anywhere text-foreground">{artist}</p>
        <p className="text-sm wrap-anywhere text-muted-foreground">{title}</p>
        {originName && <p className="text-xs font-bold text-muted-foreground">{originName}</p>}
      </PopoverContent>
    </Popover>
  );
}
