"use client";

import { Card } from "@/components/ui/card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/core";
import type { RoomSettings as Settings, RoomView } from "@/lib/roomTypes";

const orders = {
  strict: { label: msg("Sorban"), text: msg("A soron lévő után mindenki egyenként tesz lopótokent vagy passzol, körbe.") },
  free: { label: msg("Szabad lopás"), text: msg("Ha a soron lévő letette a kártyát, bárki tehet lopótokent, amikor akar.") },
};
const answers = {
  text: { label: msg("Beírós"), text: msg("Aki megállítja a zenét, a telefonján beírja az előadót és a címet.") },
  shout: { label: msg("Bemondós"), text: msg("Aki megállítja a zenét, 10 másodperc alatt hangosan bemondja. Nincs beírás.") },
};
const seconds = [20, 30, 45, 60];

/** How the game in this room goes. The host chooses in the lobby; the others read it. */
export default function RoomSettings({ room, disabled, onChange }: {
  room: RoomView;
  disabled: boolean;
  onChange: (change: Partial<Settings>) => void;
}) {
  const tx = useT();
  const settings = room.settings;
  if (!settings) return null;
  if (!room.host) return (
    <p data-testid="room-settings" className="text-center text-sm font-bold text-balance text-muted-foreground">
      {tx("Lopás: {0} · Stop: {1}", { "0": tx(orders[settings.order].label), "1": tx(answers[settings.answers].label) })}
      {settings.answers === "text" && " · " + tx("{0} mp", { "0": settings.answerSeconds })}
    </p>
  );
  return (
    <Card data-testid="room-settings" className="mx-auto w-full max-w-md gap-4 p-4">
      <div className="flex flex-col gap-2">
        <h3 className="t-section">{tx("Lopótokenek sorrendje")}</h3>
        <SegmentedControl value={settings.order} label={tx("Lopótokenek sorrendje")}
          onValueChange={(order: Settings["order"]) => { if (!disabled && order !== settings.order) onChange({ order }); }}
          options={(["strict", "free"] as const).map(value => ({ value, label: tx(orders[value].label) }))} />
        <p className="t-caption text-balance">{tx(orders[settings.order].text)}</p>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="t-section">{tx("Stop, tudom!")}</h3>
        <SegmentedControl value={settings.answers} label={tx("Stop, tudom!")}
          onValueChange={(next: Settings["answers"]) => { if (!disabled && next !== settings.answers) onChange({ answers: next }); }}
          options={(["text", "shout"] as const).map(value => ({ value, label: tx(answers[value].label) }))} />
        <p className="t-caption text-balance">{tx(answers[settings.answers].text)}</p>
        {settings.answers === "text" && <label className="flex items-center justify-between gap-3 text-sm font-bold">
          {tx("Idő a beírásra")}
          <Select aria-label={tx("Idő a beírásra")} className="w-32" disabled={disabled} value={String(settings.answerSeconds)}
            onValueChange={value => onChange({ answerSeconds: Number(value) })}
            options={seconds.map(value => ({ value: String(value), label: tx("{0} mp", { "0": value }) }))} />
        </label>}
      </div>
    </Card>
  );
}
