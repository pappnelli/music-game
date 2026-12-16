"use client";

import { Label } from "@/components/ui/label";
import { RadioCards } from "@/components/ui/radio-cards";
import { Medal, Trophy } from "lucide-react";
import { useT } from "@/lib/i18n/client";

export default function PodiumSelector({ value, onChange }: { value: boolean; onChange: (value: boolean) => void }) {
  const tx = useT();
  const rules = [
    { value: "winner" as const, label: tx("Csak a győztesig"), hint: tx("A parti véget ér, amint valaki összegyűjti a győztes kártyaszámot."), icon: <Trophy /> },
    { value: "podium" as const, label: tx("A teljes dobogóig"), hint: tx("A 2. és 3. helyért is össze kell gyűjteni a kártyákat; aki célba ért, kimarad. Három csapattól számít."), icon: <Medal /> },
  ];

  return (
    <div className="flex flex-col gap-2">
      <Label className="gap-1.5">
        <Medal className="size-4 text-secondary" />
        {tx("Meddig tartson?")}
      </Label>

      <RadioCards value={value ? "podium" : "winner"} onValueChange={(next) => onChange(next === "podium")} label={tx("Meddig tartson?")}
        options={rules} />
    </div>
  );
}
