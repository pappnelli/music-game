import { Plus } from "lucide-react";
import { TeamDisc } from "@/components/Disc";
import { cn } from "@/lib/utils";

/**
 * A place of the room's timeline. Every device renders the same text, so the shared display and the
 * phones always read alike; the position itself is only spoken, the picture shows it.
 */
export default function RoomSlot({ index, position, occupant, guess, disabled, dimmed, onClick }: {
  index: number;
  position: string;
  occupant?: { name: string; color?: string };
  /** What the occupant did here, e.g. "Tipp" or "Lopás". */
  guess?: string;
  disabled: boolean;
  /** This player cannot take a free place now. */
  dimmed: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" data-slot-index={index} data-timeline-key={`slot-${index}`} title={position} disabled={disabled} onClick={onClick}
      className={cn("group/slot relative z-1 flex shrink-0 flex-col items-center justify-center gap-1 self-stretch rounded-lg outline-none transition-[width] duration-200 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset",
        occupant ? "w-24 border-2 bg-background px-1 shadow-press-sm" : "w-11 enabled:hover:w-14",
        dimmed && !occupant && "opacity-40")}
      style={occupant ? { borderColor: occupant.color } : undefined}>
      <span className="sr-only">{position}</span>
      {occupant ? (
        <>
          <TeamDisc key={occupant.name} team={occupant} size={36} className="animate-pop-in" />
          <span className="line-clamp-3 w-full text-center text-[0.7rem] leading-tight font-black wrap-anywhere">{guess} · {occupant.name}</span>
        </>
      ) : (
        <span aria-hidden className="flex h-4/5 w-8 items-center justify-center rounded-md border-2 border-dashed border-primary/60 bg-background text-primary transition-all group-enabled/slot:group-hover/slot:w-11 group-enabled/slot:group-hover/slot:border-primary group-enabled/slot:group-hover/slot:bg-primary/15">
          <Plus className="size-4" strokeWidth={3} />
        </span>
      )}
    </button>
  );
}
