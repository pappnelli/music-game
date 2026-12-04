"use client";

import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { CalendarRange } from "lucide-react";
import { useT } from "@/lib/i18n/client";

interface YearRangeSelectorProps {
  yearStart: number;
  yearEnd: number;
  /** The oldest and newest year of the chosen list. */
  min: number;
  max: number;
  onStartChange: (value: number) => void;
  onEndChange: (value: number) => void;
}

export default function YearRangeSelector({ yearStart, yearEnd, min, max, onStartChange, onEndChange }: YearRangeSelectorProps) {
  const tx = useT();
  const top = Math.max(max, min + 1);
  const clamp = (year: number) => Math.max(min, Math.min(top, year));
  const from = clamp(yearStart);
  const to = clamp(yearEnd);

  return (
    <div className="flex flex-col gap-1">
      <Label className="gap-1.5">
        <CalendarRange className="size-4 text-primary" />
        {tx("Megjelenési évek")}
        <span className="ml-auto text-base font-black text-primary tabular-nums">{yearStart}–{yearEnd}</span>
      </Label>

      <Slider
        value={[from, to]}
        min={min}
        max={top}
        labels={[tx("Ettől"), tx("Eddig")]}
        disabled={min >= max}
        // Only the handle that moved is reported, so a saved preset keeps its out-of-range end.
        onValueChange={([start, end]) => {
          if (start !== from) onStartChange(start);
          if (end !== to) onEndChange(end);
        }}
        className="px-1"
      />
      <p aria-hidden className="flex justify-between text-xs font-semibold text-muted-foreground tabular-nums">
        <span>{min}</span>
        <span>{top}</span>
      </p>
    </div>
  );
}
