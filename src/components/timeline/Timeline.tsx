"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { motionAllowed } from "@/components/ui/motion";
import { useEdgeFadeStyle } from "@/lib/useEdgeFade";
import { cn } from "@/lib/utils";
import TimelineCard, { type TimelineEntry } from "./TimelineCard";

interface TimelineProps {
  /** Already in year order. */
  cards: readonly TimelineEntry[];
  /** "board" is the timeline in play (year, artist and title always shown); "mini" may drop to the year. */
  size?: "board" | "mini";
  /** Rail colour, normally the team's. */
  color?: string;
  /** Names the row as a group, e.g. for the guessing board. */
  label?: string;
  /** Cards are buttons that open the whole card. Off in guessing rows, where only places are buttons. */
  enlarge?: boolean;
  /** The cards arrive one after the other, as if dealt. */
  fan?: boolean;
  /** @deprecated No effect: a timeline is a horizontal row on every screen. */
  stack?: boolean;
  /** Set while something is dragged: holding it near either end scrolls the row along. */
  edgeScroll?: boolean;
  /** What stands before card `index` (and after the last one). Without it the row has no places. */
  slot?: (index: number) => ReactNode;
  /** The `data-timeline-key` to bring to the middle: `slot-2` or `card-<id>`. */
  focus?: string | null;
  className?: string;
}

/**
 * The one timeline of the app: always a single row. The cards share the width and shrink to their
 * smallest readable size; only after that does the row scroll sideways.
 */
export default function Timeline({ cards, size = "board", color = "var(--primary)", label, enlarge, fan, edgeScroll, slot, focus, className }: TimelineProps) {
  const tx = useT();
  const ref = useRef<HTMLDivElement>(null);
  const fadeStyle = useEdgeFadeStyle(ref, "x");
  const board = size === "board";

  // Which way the row can still be paged.
  const [more, setMore] = useState({ left: false, right: false });
  useEffect(() => {
    const row = ref.current;
    if (!row || !board) return;
    const update = () => {
      const left = row.scrollLeft > 4;
      const right = row.scrollLeft < row.scrollWidth - row.clientWidth - 4;
      setMore((now) => (now.left === left && now.right === right ? now : { left, right }));
    };
    update();
    row.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(row);
    if (row.firstElementChild) observer.observe(row.firstElementChild);
    return () => { row.removeEventListener("scroll", update); observer.disconnect(); };
  }, [board]);
  const page = (direction: -1 | 1) => ref.current?.scrollBy({ left: direction * ref.current.clientWidth * 0.8, behavior: motionAllowed() ? "smooth" : "auto" });

  useEffect(() => {
    const row = ref.current;
    if (!row || !focus) return;
    const frame = requestAnimationFrame(() => {
      const item = row.querySelector<HTMLElement>(`[data-timeline-key="${CSS.escape(focus)}"]`);
      if (!item) return;
      const behavior = motionAllowed() ? "smooth" as const : "auto" as const;
      if (row.scrollWidth > row.clientWidth) {
        const offset = item.getBoundingClientRect().left - row.getBoundingClientRect().left;
        row.scrollTo({ left: row.scrollLeft + offset - (row.clientWidth - item.offsetWidth) / 2, behavior });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [focus, cards.length]);

  // Done here rather than by dnd-kit, which only scrolls the ancestors of the place under the
  // dragged piece: at the edge of the row there is often a card there instead.
  useEffect(() => {
    const row = ref.current;
    if (!row || !edgeScroll) return;
    let pointer: { x: number; y: number } | null = null;
    let frame = 0;
    const move = (event: PointerEvent) => { pointer = { x: event.clientX, y: event.clientY }; };
    const step = () => {
      const box = row.getBoundingClientRect();
      if (pointer && pointer.y > box.top - 24 && pointer.y < box.bottom + 24) {
        const direction = pointer.x < box.left + 48 ? -1 : pointer.x > box.right - 48 ? 1 : 0;
        row.scrollLeft += direction * 8;
      }
      frame = requestAnimationFrame(step);
    };
    window.addEventListener("pointermove", move);
    frame = requestAnimationFrame(step);
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(frame); };
  }, [edgeScroll]);

  const row = (
    <div ref={ref} data-timeline-scroll="" style={fadeStyle} className={cn("w-full min-w-0 touch-pan-x touch-pan-y overflow-x-auto overflow-y-hidden overscroll-x-contain", !board && className)}>
      <div role={label ? "group" : undefined} aria-label={label}
        className={cn("relative flex w-full min-w-min items-stretch justify-center",
          // Only a thin gap between the cards. With places it is split in two, since a closed place
          // is a flex item of no width between them.
          board && (slot ? "gap-[0.1875rem]" : "gap-1.5"),
          // A place takes room only while it is open. The row holds that room back as padding and
          // gives it up as the place opens, so its width stays the same and a full row does not
          // become scrollable under the pointer. The 0.75rem that always stays is for the plus on
          // the two ends.
          board && slot && "px-3 transition-[padding] duration-200 ease-out [&:has([data-slot-target]):not(:has([data-slot-open]))]:px-[2.75rem]",
          board ? "h-36 py-2.5 short:h-30 sm:h-40" : "h-20 gap-1.5 px-1 py-1.5")}>
        <span aria-hidden className={cn("pointer-events-none absolute top-1/2 h-1 -translate-y-1/2", board ? "inset-x-0" : "inset-x-2 rounded-full")}
          style={{ background: `color-mix(in oklch, ${color}, transparent 25%)`, boxShadow: `0 2px 0 0 color-mix(in oklch, ${color}, black 30%)` }} />
        {slot?.(0)}
        {cards.map((card, index) => (
          <Fragment key={card.id}>
            <TimelineCard card={card} size={size} tone={index} enlarge={enlarge} delay={fan ? 600 + index * 90 : undefined} />
            {slot?.(index + 1)}
          </Fragment>
        ))}
      </div>
    </div>
  );
  if (!board) return row;

  const arrow = "absolute top-1/2 z-20 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border-2 border-primary bg-popover text-primary shadow-press-sm shadow-primary-deep outline-none focus-visible:ring-3 focus-visible:ring-ring/60";
  return (
    <div className={cn("relative w-full min-w-0", className)}>
      {row}
      {more.left && (
        <button type="button" data-timeline-page="" data-token-ui="" aria-label={tx("Idővonal balra")} onClick={() => page(-1)} className={cn(arrow, "left-1")}>
          <ChevronLeft className="size-6" aria-hidden />
        </button>
      )}
      {more.right && (
        <button type="button" data-timeline-page="" data-token-ui="" aria-label={tx("Idővonal jobbra")} onClick={() => page(1)} className={cn(arrow, "right-1")}>
          <ChevronRight className="size-6" aria-hidden />
        </button>
      )}
    </div>
  );
}
