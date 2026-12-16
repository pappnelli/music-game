import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

const LEVELS = 5;
/** Measured scores run from 0 to about a million (see popularity.json). */
const MAX = 1_000_000;

/** How well known the recording is, as five bars. */
export default function PopularityMeter({ popularity }: { popularity: number }) {
  const tx = useT();
  const level = Math.min(LEVELS, Math.max(1, Math.ceil((popularity / MAX) * LEVELS)));
  const names = [tx("Ritkaság"), tx("Kevesen ismerik"), tx("Ismert"), tx("Népszerű"), tx("Sláger")];

  return (
    <div className="relative mt-1.5 flex items-center gap-2 rounded-full border-2 border-border bg-card px-2.5 py-1"
      role="meter" aria-label={tx("Népszerűség")} aria-valuemin={1} aria-valuemax={LEVELS} aria-valuenow={level} aria-valuetext={names[level - 1]}>
      <span aria-hidden className="flex h-4 items-end gap-0.5">
        {Array.from({ length: LEVELS }, (_, index) => (
          <span key={index} style={{ height: `${40 + index * 15}%` }}
            className={cn("w-1.5 rounded-full", index < level ? "bg-gradient-to-t from-primary to-secondary" : "bg-muted-foreground/20")} />
        ))}
      </span>
      <span aria-hidden className="text-[0.7rem] font-black tracking-wide text-muted-foreground uppercase">{names[level - 1]}</span>
    </div>
  );
}
