"use client";

import { Label } from "@/components/ui/label";
import { RadioCards } from "@/components/ui/radio-cards";
import type { TieBreak } from "@/lib/store/gameSlice";
import { Coins, Scale, Swords } from "lucide-react";
import { useT } from "@/lib/i18n/client";

interface TieBreakSelectorProps {
  value: TieBreak;
  onChange: (value: TieBreak) => void;
}

export default function TieBreakSelector({ value, onChange }: TieBreakSelectorProps) {
  const tx = useT();
  const rules = [
    { value: "values" as const, label: tx("Értékek döntenek"), hint: tx("Egyenlő kártyaszámnál a több token, utána a több saját találat nyer."), icon: <Coins /> },
    { value: "battle" as const, label: tx("Zenecsata"), hint: tx("A döntetlenben álló csapatok új dalra tippelnek évszámot; aki közelebb jár, előrébb végez."), icon: <Swords /> },
  ];

  return (
    <div className="flex flex-col gap-2">
      <Label className="gap-1.5">
        <Scale className="size-4 text-secondary" />
        {tx("Döntetlen esetén")}
      </Label>

      <RadioCards value={value} onValueChange={onChange} label={tx("Döntetlen esetén")}
        options={rules} />
    </div>
  );
}
