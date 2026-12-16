"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import type { MailSettings } from "@/lib/historyTypes";
import { messageOf, playerApi } from "@/lib/playerClient";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/core";

const options = [
  { key: "friends", label: msg("Barátjelölés"), help: msg("Levél, ha valaki bejelöl.") },
  { key: "duels", label: msg("Új zenepárbaj"), help: msg("Levél, ha egy barátod kihív.") },
] as const;

/** The optional e-mails. Sign-in links are not listed: they are only sent on request. */
export default function MailSettingsCard() {
  const tx = useT();
  const [settings, setSettings] = useState<MailSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const load = useCallback(() => playerApi<MailSettings>("player/mail")
    .then(next => { setSettings(next); setNotice(""); })
    .catch(e => setNotice(messageOf(e))), []);
  useEffect(() => { void load(); }, [load]);

  async function save(next: MailSettings) {
    setBusy(true);
    setNotice("");
    try {
      setSettings(await playerApi<MailSettings>("player/mail", next));
      setNotice(tx("Az értesítési beállítást elmentettük."));
    } catch (e) { setNotice(messageOf(e)); }
    finally { setBusy(false); }
  }

  return (
    <Card className="gap-4 p-5">
      <h2 className="text-xl font-black">{tx("E-mail-értesítések")}</h2>
      {settings ? options.map(({ key, label, help }) => (
        <label key={key} className="flex min-h-11 items-center justify-between gap-3">
          <span className="grid">
            <span className="font-bold">{tx(label)}</span>
            <span id={"mail-" + key} className="text-sm font-semibold text-muted-foreground">{tx(help)}</span>
          </span>
          <Switch aria-label={tx(label)} aria-describedby={"mail-" + key} checked={settings[key]} disabled={busy}
            onCheckedChange={checked => void save({ ...settings, [key]: checked })} />
        </label>
      )) : notice ? <Button variant="outline" onClick={() => void load()}>{tx("Beállítások újratöltése")}</Button>
        : <div role="status" className="grid gap-3"><span className="sr-only">{tx("Értesítési beállítások betöltése…")}</span>
          <Skeleton className="h-11" /><Skeleton className="h-11" /></div>}
      <p role="status" className="text-sm font-semibold">{notice}</p>
    </Card>
  );
}
