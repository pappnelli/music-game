"use client";

import { Label } from "@/components/ui/label";
import { Stepper } from "@/components/ui/stepper";
import { Trophy } from "lucide-react";
import { useT } from "@/lib/i18n/client";

interface WinnerCardsSelectorProps {
  value: number;
  onChange: (value: number) => void;
}

export default function WinnerCardsSelector({ value, onChange }: WinnerCardsSelectorProps) {
  const tx = useT();
  return (
    <div className="flex flex-col gap-2">
      <Label className="gap-1.5">
        <Trophy className="size-4 text-secondary" />
        {tx("Kártyák száma a győzelemhez")}
      </Label>

      <Stepper value={value} min={2} onChange={(next) => next !== null && onChange(next)} label={tx("Kártyák száma a győzelemhez")}
        decreaseLabel={tx("Győzelemhez szükséges kártyaszám csökkentése")} increaseLabel={tx("Győzelemhez szükséges kártyaszám növelése")} />
    </div>
  );
}
