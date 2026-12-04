"use client";

import { useState } from "react";
import { Bookmark, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useT } from "@/lib/i18n/client";
import type { PartyPreset } from "@/lib/playerTypes";

/** The signed-in player's saved party settings: pick one to load it, or save the current ones. */
export default function SavedPresets({ presets, active, onLoad, onSave }: {
  presets: { name: string; rules: PartyPreset }[];
  active: string;
  onLoad: (preset: { name: string; rules: PartyPreset }) => void;
  onSave: (name: string) => Promise<void>;
}) {
  const tx = useT();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!name.trim() || saving) return;
    setSaving(true);
    await onSave(name.trim());
    setSaving(false);
    setOpen(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <Label className="gap-1.5">
        <Bookmark className="size-4 text-secondary" />
        {tx("Mentett partibeállítások")}
      </Label>
      <div className="flex items-center gap-2">
        <Select
          aria-label={tx("Mentett partibeállítások")}
          className="min-w-0 flex-1"
          value={active}
          disabled={!presets.length}
          placeholder={presets.length ? tx("Válassz beállítást") : tx("Még nincs mentett")}
          options={presets.map(preset => ({ value: preset.name, label: preset.name }))}
          onValueChange={next => {
            const preset = presets.find(item => item.name === next);
            if (preset) onLoad(preset);
          }}
        />
        <Button type="button" variant="outline" onClick={() => { setName(active); setOpen(true); }}>
          <Save />{tx("Mentés")}
        </Button>
      </div>
      {active && <p className="text-xs font-semibold text-muted-foreground">{tx("Betöltött beállítás · {0}", { "0": active })}</p>}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{tx("Beállítás mentése")}</DialogTitle>
            <DialogDescription>{tx("Azonos névvel a korábbi mentés felülíródik.")}</DialogDescription>
          </DialogHeader>
          <Field label={tx("Beállítás neve")}>
            <Input maxLength={80} value={name} onChange={event => setName(event.target.value)}
              onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); void save(); } }} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>{tx("Mégse")}</Button>
            <Button type="button" disabled={!name.trim() || saving} onClick={() => void save()}>{tx("Beállítás mentése")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
