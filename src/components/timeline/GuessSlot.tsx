import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

/** A place in a guessing timeline (solo, warm-up, duel): one tap is the answer. */
export default function GuessSlot({ index, label, onClick, disabled }: { index: number; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" data-timeline-key={`slot-${index}`} aria-label={label} title={label} onClick={onClick} disabled={disabled}
      className={cn("group/slot relative z-1 flex w-11 shrink-0 items-center justify-center self-stretch rounded-lg outline-none",
        "transition-[width] duration-200 hover:w-14 focus-visible:w-14 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-50")}>
      <span aria-hidden className="flex h-4/5 w-7 items-center justify-center rounded-md border-2 border-dashed border-primary/60 bg-background text-primary transition-all group-hover/slot:w-11 group-hover/slot:border-primary group-hover/slot:bg-primary/15 group-focus-visible/slot:w-11 group-focus-visible/slot:bg-primary/15">
        <Plus className="size-4" strokeWidth={3} />
      </span>
    </button>
  );
}
