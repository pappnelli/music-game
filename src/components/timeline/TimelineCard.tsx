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

/** The strip on top of a card tells quietly how it was got. */
const strips = {
  earned: "bg-gradient-to-r from-primary via-secondary to-accent",
  start: "bg-muted-foreground/35",
  stolen: "bg-[repeating-linear-gradient(135deg,var(--primary)_0_5px,var(--accent)_5px_10px)]",
};

const face = "border-[color-mix(in_oklch,var(--primary),transparent_50%)] bg-[linear-gradient(165deg,color-mix(in_oklch,var(--primary),var(--background)_85%),var(--background)_50%)]";

/** A card of the one-row timeline. Tapping or hovering shows the whole text. */
export default function TimelineCard({ card, size, stack, enlarge, delay }: { card: TimelineEntry; size: "board" | "mini"; stack?: boolean; enlarge?: boolean; delay?: number }) {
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
      className={cn("relative z-1 flex w-0 flex-1 animate-pop-in flex-col items-center justify-center overflow-hidden rounded-lg border-2 text-center outline-none focus-visible:ring-3 focus-visible:ring-ring", face,
        board
          ? "max-w-40 min-w-22 gap-1 px-1 pt-2.5 pb-1.5 shadow-press-md shadow-primary-deep short:gap-0.5"
          : "@container max-w-30 min-w-14 gap-0.5 px-1 pt-1.5 pb-0.5 shadow-press-sm shadow-primary-deep",
        stack && "max-sm:min-h-13 max-sm:w-full max-sm:max-w-none max-sm:min-w-0 max-sm:flex-none max-sm:flex-row max-sm:justify-start max-sm:gap-3 max-sm:px-3 max-sm:pt-2.5 max-sm:pb-1.5 max-sm:text-left",
        full && "cursor-zoom-in")}>
      <span aria-hidden className={cn("absolute inset-x-0 top-0 h-1.5", strips[origin ?? "earned"])} />
      <span className={cn("leading-none font-black text-foreground tabular-nums", board ? "text-xl" : "text-sm")}>{year}</span>
      {(artist || title) && (
        <span className={cn("contents", stack && "max-sm:flex max-sm:min-w-0 max-sm:flex-1 max-sm:flex-col")}>
          {artist && <span className={cn("w-full leading-tight font-bold wrap-anywhere text-foreground",
            board ? "line-clamp-2 text-xs short:line-clamp-1" : "hidden truncate text-[0.7rem] @min-[4.75rem]:block", stack && "max-sm:line-clamp-1")}>{artist}</span>}
          {title && <span className={cn("w-full leading-tight wrap-anywhere text-muted-foreground",
            board ? "line-clamp-2 text-xs short:line-clamp-1" : "hidden truncate text-[0.7rem] @min-[6rem]:block", stack && "max-sm:line-clamp-1")}>{title}</span>}
        </span>
      )}
      {!full && board && (
        <>
          <Disc size={26} />
          {note && <span className="line-clamp-2 text-xs leading-tight font-bold text-muted-foreground">{note}</span>}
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
