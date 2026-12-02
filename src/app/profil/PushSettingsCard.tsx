"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/core";
import { messageOf, playerApi } from "@/lib/playerClient";
import { currentSubscription, pushSupport, subscribePush, unsubscribePush, type PushSupport } from "@/lib/pushClient";

type State = { support: PushSupport; publicKey: string | null; subscribed: boolean };

/** Notifications of this device. The browser's permission prompt only appears after the switch is used. */
export default function PushSettingsCard() {
  const tx = useT();
  const [state, setState] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(() => fetch("/api/push", { cache: "no-store" })
    .then(response => response.ok ? response.json() as Promise<{ publicKey: string | null }> : Promise.reject(new Error(msg("A művelet sikertelen."))))
    .then(async ({ publicKey }) => {
      const support = pushSupport();
      const subscription = support === "ok" && publicKey ? await currentSubscription() : null;
      const subscribed = !!subscription && Notification.permission === "granted"
        && (await playerApi<{ subscribed: boolean }>("push", { action: "status", endpoint: subscription.endpoint })).subscribed;
      setState({ support, publicKey, subscribed });
      setNotice("");
    })
    .catch(e => setNotice(messageOf(e))), []);
  useEffect(() => { void load(); }, [load]);

  async function toggle(on: boolean) {
    if (!state?.publicKey) return;
    setBusy(true);
    setNotice("");
    try {
      if (!on) {
        await unsubscribePush();
        setState({ ...state, subscribed: false });
        setNotice(msg("Az értesítéseket kikapcsoltuk ezen az eszközön."));
      } else if (await subscribePush(state.publicKey) === "denied") {
        setNotice(msg("A böngésző nem engedélyezi az értesítéseket. A webhely beállításaiban engedélyezheted."));
      } else {
        setState({ ...state, subscribed: true });
        setNotice(msg("Az értesítéseket bekapcsoltuk ezen az eszközön."));
      }
    } catch (e) { setNotice(messageOf(e)); }
    finally { setBusy(false); }
  }

  return (
    <Card className="gap-3 p-5">
      <h2 className="text-xl font-black">{tx("Push értesítések")}</h2>
      {!state ? notice ? <Button variant="outline" onClick={() => void load()}>{tx("Beállítások újratöltése")}</Button>
          : <p role="status" className="text-sm font-semibold text-muted-foreground">{tx("Értesítési beállítások betöltése…")}</p>
        : !state.publicKey ? <p className="text-sm font-semibold text-muted-foreground">{tx("A push értesítés nincs beállítva.")}</p>
        : state.support === "ios-install" ? <p className="text-sm font-semibold text-muted-foreground">{tx("iPhone-on és iPaden az értesítés csak a kezdőképernyőre telepített alkalmazásban működik: koppints a Megosztás, majd a Főképernyőhöz adás pontra, és onnan nyisd meg az appot.")}</p>
        : state.support === "unsupported" ? <p className="text-sm font-semibold text-muted-foreground">{tx("Ez a böngésző nem támogatja a push értesítéseket.")}</p>
        : <label className="flex min-h-11 items-center justify-between gap-3">
            <span className="grid">
              <span className="font-bold">{tx("Értesítések ezen az eszközön")}</span>
              <span id="push-help" className="text-sm font-semibold text-muted-foreground">{tx("Új barátjelölésről és rád váró párbajról szólunk. Kijelentkezéskor kikapcsol.")}</span>
            </span>
            <Switch aria-label={tx("Értesítések ezen az eszközön")} aria-describedby="push-help" checked={state.subscribed} disabled={busy}
              onCheckedChange={on => void toggle(on)} />
          </label>}
      <p role="status" className="text-sm font-semibold">{notice && tx(notice)}</p>
    </Card>
  );
}
