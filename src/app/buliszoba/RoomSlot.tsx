import { useDroppable } from "@dnd-kit/core";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A place of the room's timeline, as in the main game: invisible until a piece is over it, or faintly
 * marked on a touch screen while this device has something to place. A filled place shows its piece.
 */
export default function RoomSlot({ index, label, target, highlighted, disabled, piece, onClick }: {
  index: number;
  label: string;
  /** This device could put its piece here. */
  target: boolean;
  highlighted: boolean;
  disabled: boolean;
  piece?: ReactNode;
  onClick: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `slot-${index}`, data: { index }, disabled: !target });
  const filled = !!piece;
  const lit = target && !filled && (highlighted || isOver);
  const open = target && !filled;

  return (
    <div ref={setNodeRef} data-slot-index={index} data-timeline-key={`slot-${index}`} title={label}
      role={open ? "button" : undefined} tabIndex={open && !disabled ? 0 : undefined}
      aria-label={open ? label : undefined} aria-disabled={open && disabled ? true : undefined}
      onKeyDown={event => {
        if (open && !disabled && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onClick();
        }
      }}
      onClick={() => { if (open && !disabled) onClick(); }}
      className={cn("group/slot relative flex shrink-0 items-center justify-center self-stretch rounded-lg outline-none",
        lit ? "z-10" : "z-1",
        filled ? "w-16 max-sm:h-16 max-sm:w-full" : "w-3 max-sm:h-3 max-sm:w-full",
        open && "cursor-pointer")}>
      {filled ? (
        <div className="relative flex h-4/5 w-14 items-center justify-center animate-pop-in max-sm:h-14">{piece}</div>
      ) : open && (
        <span aria-hidden className={cn("pointer-events-none absolute h-4/5 w-14 rounded-md border-2 border-dashed border-primary bg-primary/15 transition-opacity duration-150 max-sm:h-10 max-sm:w-4/5",
          lit ? "animate-pulse opacity-100"
            : "opacity-0 group-focus-visible/slot:opacity-100 [@media(hover:none)]:w-2.5 [@media(hover:none)]:opacity-60 max-sm:[@media(hover:none)]:h-2 max-sm:[@media(hover:none)]:w-2/5")} />
      )}
    </div>
  );
}
