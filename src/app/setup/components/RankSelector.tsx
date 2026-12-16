"use client";

import { Label } from "@/components/ui/label";
import { RadioCards } from "@/components/ui/radio-cards";
import { Stepper } from "@/components/ui/stepper";
import type { RankRule } from "@/lib/store/gameSlice";
import { ChartNoAxesColumn } from "lucide-react";
import { useT } from "@/lib/i18n/client";

const initial: RankRule = { by: "all", from: 1, to: 10, short: "partial" };

/** Which places of each year's popularity list go into the deck: a higher range is a harder party. */
export default function RankSelector({ value, onChange }: { value: RankRule | null; onChange: (value: RankRule | null) => void }) {
  const tx = useT();
  const change = (part: Partial<RankRule>) => onChange({ ...(value ?? initial), ...part });

  return (
    <div className="flex flex-col gap-2">
      <Label className="gap-1.5">
        <ChartNoAxesColumn className="size-4 text-primary" />
        {tx("Népszerűség szerinti válogatás")}
      </Label>

      <RadioCards value={value?.by ?? "off"} label={tx("Népszerűség szerinti válogatás")}
        onValueChange={(next) => (next === "off" ? onChange(null) : change({ by: next }))}
        options={[
          { value: "off" as const, label: tx("Nincs rangsor") },
          { value: "all" as const, label: tx("Minden műfaj egyben"), hint: tx("Évente egyetlen, rögzített lista az összes műfajból; a műfajválasztás utána csak szűr.") },
          { value: "year" as const, label: tx("Választott műfajok egyben"), hint: tx("Az évi lista csak a bejelölt műfajok dalaiból áll, és ezek legkisebb helyezéseit nézi.") },
          { value: "genre" as const, label: tx("Műfajonkénti rangsor"), hint: tx("Évente minden választott műfaj külön listát ad.") },
        ]} />

      {value && <>
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-bold">{tx("Ettől a helytől")}</span>
            <Stepper value={value.from} min={1} max={999} label={tx("Ettől a helytől")}
              onChange={(from) => from && change({ from, to: Math.max(from, value.to) })}
              decreaseLabel={tx("Kezdő helyezés csökkentése")} increaseLabel={tx("Kezdő helyezés növelése")} />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs font-bold">{tx("Eddig a helyig")}</span>
            <Stepper value={value.to} min={1} max={999} label={tx("Eddig a helyig")}
              onChange={(to) => to && change({ to, from: Math.min(to, value.from) })}
              decreaseLabel={tx("Záró helyezés csökkentése")} increaseLabel={tx("Záró helyezés növelése")} />
          </div>
        </div>
        <p className="text-xs font-semibold text-muted-foreground">{tx("Az 1. hely a legismertebb dal: a nagyobb számok nehezebb partit adnak. Amiről nincs adat, a lista végére kerül.")}</p>

        <span className="text-xs font-bold">{tx("Ha egy évben nincs ennyi dal")}</span>
        <RadioCards value={value.short} onValueChange={(short) => change({ short })} label={tx("Ha egy évben nincs ennyi dal")}
          options={[
            { value: "partial" as const, label: tx("Jöjjön, ami van") },
            { value: "skip" as const, label: tx("Maradjon ki az egész") },
          ]} />
      </>}
    </div>
  );
}
