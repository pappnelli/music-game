"use client";

import { Label } from "@/components/ui/label";
import { RadioCards } from "@/components/ui/radio-cards";
import { FlagOff, RefreshCcw, Timer } from "lucide-react";
import { useT } from "@/lib/i18n/client";

interface FinalRoundRuleSelectorProps {
  value: "instant" | "complete";
  onChange: (value: "instant" | "complete") => void;
}

export default function FinalRoundRuleSelector({ value, onChange }: FinalRoundRuleSelectorProps) {
  const tx = useT();
  const rules = [
    { id: "instant" as const, label: tx("Azonnali befejezés"), hint: tx("A játék véget ér, amint egy csapat eléri a győzelmi feltételt."), icon: FlagOff },
    { id: "complete" as const, label: tx("Az utolsó kör végigjátszása"), hint: tx("Minden csapat ugyanannyiszor kerül sorra."), icon: RefreshCcw },
  ];

  return (
    <div className="flex flex-col gap-2">
      <Label className="gap-1.5">
        <Timer className="size-4 text-secondary" />
        {tx("Az utolsó kör szabálya")}
      </Label>

      <RadioCards value={value} onValueChange={onChange} label={tx("Az utolsó kör szabálya")}
        options={rules.map(({ id, label, hint, icon: Icon }) => ({ value: id, label, hint, icon: <Icon /> }))} />
    </div>
  );
}
