"use client";

import { useEffect, useRef, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The place a point of the timeline in `root` means: after every card whose middle is left of it,
 * so the right half of a card is the place behind it and the left half the place before it.
 * Measured on the live layout: an open place pushes the cards aside, which keeps it open until
 * the pointer has clearly moved on to another card.
 */
export function placeAt(root: ParentNode | null, x: number): number | null {
  if (!root?.querySelector("[data-slot-index]")) return null;
  let index = 0;
  for (const card of root.querySelectorAll<HTMLElement>('[data-timeline-key^="card-"]')) {
    const box = card.getBoundingClientRect();
    if (box.left + box.width / 2 < x) index++;
  }
  return index;
}

/**
 * A place of a big timeline, between two cards or at an end. It takes no room until a piece is over
 * it: then it opens and shows where the piece will land. While a piece can be put here without
 * dragging, it carries a small plus.
 */
export function TimelinePlace({ ref, index, label, title, target, open, disabled, piece, quiet, onActivate }: {
  ref?: Ref<HTMLDivElement>;
  index: number;
  label: string;
  title?: string;
  /** A piece could be put here now. */
  target: boolean;
  /** A piece is over it. */
  open: boolean;
  disabled?: boolean;
  /** What already stands here. */
  piece?: ReactNode;
  /** No plus on a free place: it shows only once a piece is over it. */
  quiet?: boolean;
  onActivate: () => void;
}) {
  const filled = !!piece;
  const free = target && !filled;
  const opened = free && open;

  return (
    <div ref={ref} data-token-ui="" data-slot-index={index} data-timeline-key={`slot-${index}`} title={title}
      data-slot-target={free ? "" : undefined} data-slot-open={opened ? "" : undefined}
      role={free ? "button" : undefined} tabIndex={free && !disabled ? 0 : undefined}
      aria-label={free ? label : undefined} aria-disabled={free && disabled ? true : undefined}
      onKeyDown={event => {
        if (free && !disabled && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onActivate();
        }
      }}
      onClick={() => { if (free && !disabled) onActivate(); }}
      className={cn("group/slot relative flex shrink-0 items-center justify-center self-stretch outline-none transition-[width] duration-200 ease-out",
        filled || opened ? "w-16" : "w-0",
        filled || opened ? "z-10" : "z-2",
        free && "cursor-pointer")}>
      {filled ? (
        <div className="relative flex h-4/5 w-14 items-center justify-center animate-pop-in">{piece}</div>
      ) : free && (
        <>
          <span aria-hidden className={cn("pointer-events-none absolute inset-x-1 h-4/5 flex items-center justify-center rounded-lg border-2 border-rim bg-candy text-2xl font-black text-candy-ink transition-opacity duration-200",
            opened ? "opacity-60" : "opacity-0")}>?</span>
          {/* The hit area grows up and down only: sideways it would stick out of the row's ends. */}
          <span aria-hidden data-slot-plus="" className={cn("relative flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-popover text-primary shadow-press-xs shadow-primary-deep transition-[opacity,scale] duration-200 ease-out after:absolute after:inset-x-0 after:-inset-y-3 group-focus-visible/slot:ring-3 group-focus-visible/slot:ring-ring/60",
            (opened || quiet) && "scale-75 opacity-0", quiet && "group-focus-visible/slot:scale-100 group-focus-visible/slot:opacity-100", disabled && "opacity-40")}>
            <Plus className="size-3.5" strokeWidth={4} />
          </span>
        </>
      )}
    </div>
  );
}

// Where the pointer last was, so a piece picked up with a click appears under it at once.
let pointer = { x: 0, y: 0 };
if (typeof document !== "undefined") {
  const track = (event: PointerEvent) => { pointer = { x: event.clientX, y: event.clientY }; };
  document.addEventListener("pointerdown", track, { capture: true, passive: true });
  document.addEventListener("pointermove", track, { capture: true, passive: true });
}

/** A piece picked up with a click or a tap: it follows the pointer, with no button held. */
export function CarriedPiece({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const follow = () => {
      if (ref.current) ref.current.style.transform = `translate(${pointer.x}px, ${pointer.y}px) translate(-50%, -50%)`;
    };
    follow();
    document.addEventListener("pointerdown", follow);
    document.addEventListener("pointermove", follow);
    return () => {
      document.removeEventListener("pointerdown", follow);
      document.removeEventListener("pointermove", follow);
    };
  }, []);

  return createPortal(
    <div ref={ref} aria-hidden data-carried-piece="" className="pointer-events-none fixed top-0 left-0 z-(--z-drag)">
      <div className="scale-110 rotate-3 opacity-90">{children}</div>
    </div>,
    document.body,
  );
}
