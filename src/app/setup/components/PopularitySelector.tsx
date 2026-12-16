"use client";

import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Flame } from "lucide-react";
import type { PopularityRange } from "@/lib/deckFilters";
import { useT } from "@/lib/i18n/client";

/** How well known the party's songs may be. The full range is stored as no filter at all. */
export default function PopularitySelector({ value, onChange }: { value: PopularityRange | null; onChange: (value: PopularityRange | null) => void }) {
  const tx = useT();
  const { min, max } = value ?? { min: 0, max: 100 };

  return (
    <div className="flex flex-col gap-1">
      <Label className="gap-1.5">
        <Flame className="size-4 text-primary" />
        {tx("Népszerűség")}
        <span className="ml-auto text-base font-black text-primary tabular-nums">{value ? `${min}–${max}` : tx("Mindegy")}</span>
      </Label>

      <Slider
        value={[min, max]}
        min={0}
        max={100}
        step={5}
        labels={[tx("Ettől"), tx("Eddig")]}
        onValueChange={([from, to]) => onChange(from <= 0 && to >= 100 ? null : { min: from, max: to })}
        className="px-1"
      />
      <p aria-hidden className="flex justify-between text-xs font-semibold text-muted-foreground">
        <span>{tx("Ritkaság")}</span>
        <span>{tx("Világsláger")}</span>
      </p>
      {value && <p className="text-xs font-semibold text-muted-foreground">{tx("A népszerűségi adat nélküli dalok ilyenkor kimaradnak.")}</p>}
    </div>
  );
}
