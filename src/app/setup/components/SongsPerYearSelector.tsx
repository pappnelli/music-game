"use client";

import { Label } from "@/components/ui/label";
import { Stepper } from "@/components/ui/stepper";
import { Package } from "lucide-react";
import { useT } from "@/lib/i18n/client";

interface SongsPerYearSelectorProps {
  value: number | null;
  onChange: (value: number | null) => void;
}

export default function SongsPerYearSelector({ value, onChange }: SongsPerYearSelectorProps) {
  const tx = useT();
  return (
    <div className="flex flex-col gap-2">
      <Label className="gap-1.5">
        <Package className="size-4 text-primary" />
        {tx("Dalok száma évente")}
      </Label>

      <Stepper value={value} min={1} nullable onChange={onChange} label={tx("Dalok száma évente")} placeholder={tx("Nincs korlát")}
        decreaseLabel={tx("Évenkénti dalszám csökkentése")} increaseLabel={tx("Évenkénti dalszám növelése")} />

      <p className="text-xs font-semibold text-muted-foreground">{tx("Korlát nélkül hagyd üresen.")}</p>
    </div>
  );
}
