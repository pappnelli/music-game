"use client";

import { Label } from "@/components/ui/label";
import { Stepper } from "@/components/ui/stepper";
import { Zap } from "lucide-react";
import { useT } from "@/lib/i18n/client";

interface StartTokenSelectorProps {
  value: number;
  onChange: (value: number) => void;
}

export default function StartTokenSelector({ value, onChange }: StartTokenSelectorProps) {
  const tx = useT();
  return (
    <div className="flex flex-col gap-2">
      <Label className="gap-1.5">
        <Zap className="size-4 text-secondary" />
        {tx("Kezdő lopótokenek")}
      </Label>

      <Stepper value={value} min={0} onChange={(next) => next !== null && onChange(next)} label={tx("Kezdő lopótokenek")}
        decreaseLabel={tx("Kezdőtokenek számának csökkentése")} increaseLabel={tx("Kezdőtokenek számának növelése")} />
    </div>
  );
}
