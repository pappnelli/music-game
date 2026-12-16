"use client";

import { setDisplayPrefs, useDisplayPrefs, type DisplayPrefs } from "@/app/game/components/displayPrefs";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/core";

const choices = {
  shout: { label: msg("Bemondós"), text: msg("Aki megállítja a zenét, 10 másodperc alatt hangosan bemondja. Nincs beírás.") },
  text: { label: msg("Beírós"), text: msg("Aki megállítja a zenét, 30 másodperc alatt beírja ide az előadót és a címet.") },
};

/** How a "stop, I know it" is answered in a party on one shared screen. */
export default function StopAnswersSelector() {
  const tx = useT();
  const { stopAnswers } = useDisplayPrefs();
  return (
    <div className="flex flex-col gap-2" data-testid="stop-answers">
      <h3 className="t-section">{tx("Stop, tudom!")}</h3>
      <SegmentedControl value={stopAnswers} label={tx("Stop, tudom!")}
        onValueChange={(next: DisplayPrefs["stopAnswers"]) => setDisplayPrefs({ stopAnswers: next })}
        options={(["shout", "text"] as const).map(value => ({ value, label: tx(choices[value].label) }))} />
      <p className="t-caption text-balance">{tx(choices[stopAnswers].text)}</p>
    </div>
  );
}
