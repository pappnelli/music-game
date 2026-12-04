"use client";

import { Fragment, useEffect, useRef, type ReactNode } from "react";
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
  const ref = useRef<HTMLDivElement>(null);
  const fadeStyle = useEdgeFadeStyle(ref, "x");

  useEffect(() => {
    const row = ref.current;
    if (!row || !focus) return;
    const frame = requestAnimationFrame(() => {
      const item = row.querySelector<HTMLElement>(`[data-timeline-key="${CSS.escape(focus)}"]`);
      if (!item || row.scrollWidth <= row.clientWidth) return;
      const offset = item.getBoundingClientRect().left - row.getBoundingClientRect().left;
      row.scrollTo({ left: row.scrollLeft + offset - (row.clientWidth - item.offsetWidth) / 2, behavior: motionAllowed() ? "smooth" : "auto" });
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

  const board = size === "board";

  return (
    <div ref={ref} data-timeline-scroll="" style={fadeStyle} className={cn("w-full min-w-0 overflow-x-auto overflow-y-hidden", className)}>
      <div role={label ? "group" : undefined} aria-label={label}
        className={cn("relative flex w-full min-w-min items-stretch justify-center",
          // Without places between them the cards need their own gap.
          board && !slot && "gap-2",
          board ? "h-36 px-2 py-2.5 short:h-30 sm:h-40 fit:px-3" : "h-20 gap-1.5 px-1 py-1.5")}>
        <span aria-hidden className="pointer-events-none absolute inset-x-2 top-1/2 h-1 -translate-y-1/2 rounded-full"
          style={{ background: `color-mix(in oklch, ${color}, transparent 25%)`, boxShadow: `0 2px 0 0 color-mix(in oklch, ${color}, black 30%)` }} />
        {slot?.(0)}
        {cards.map((card, index) => (
          <Fragment key={card.id}>
            <TimelineCard card={card} size={size} enlarge={enlarge} delay={fan ? 600 + index * 90 : undefined} />
            {slot?.(index + 1)}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
