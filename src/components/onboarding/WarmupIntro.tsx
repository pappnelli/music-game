"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CircleHelp, Library, Users, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/core";

export const introKey = "music-game:intro:v1";

const steps: { icon: LucideIcon; title: string; text: string; href?: string; link?: string }[] = [
  { icon: Users, title: msg("Játsszatok csapatban"), text: msg("A Partiban egy közös kijelzőn mérkőztök, lopótokenekkel és visszavonással."), href: "/setup", link: msg("Parti beállítása") },
  { icon: Library, title: msg("Vagy folytasd egyedül"), text: msg("A Szólóban nagyobb listával, a saját tempódban építed az idővonalat."), href: "/solo", link: msg("Szóló megnyitása") },
  { icon: CircleHelp, title: msg("Ha elakadsz"), text: msg("A játékképernyők „?” gombja megmutatja a szabályokat. A hangerőt és az animációkat a Beállításokban találod."), href: "/sugo", link: msg("Hogyan játssz?") },
];

/**
 * Three skippable steps under the first finished warm-up. It is part of the page (not a pop-up), so
 * it never blocks the result, and it is marked as seen the first time it appears.
 */
export default function WarmupIntro() {
  const tx = useT();
  const [step, setStep] = useState<number | null>(null);
  useEffect(() => {
    try {
      if (localStorage.getItem(introKey)) return;
      localStorage.setItem(introKey, "seen");
    } catch {
      return; // Without storage it could not be shown only once, so it is not shown at all.
    }
    // Deferred so the effect does not set state synchronously.
    queueMicrotask(() => setStep(0));
  }, []);

  if (step === null) return null;
  const { icon: Icon, title, text, href, link } = steps[step];
  const last = step === steps.length - 1;

  return (
    <Card role="region" aria-label={tx("Rövid bevezető")} className="gap-3 border-primary p-5 shadow-[0_6px_0_0_color-mix(in_oklch,var(--primary),black_25%)]">
      <p className="text-xs font-black tracking-wide text-muted-foreground uppercase">{tx("Mi jön ezután? · {0} / {1}", { "0": step + 1, "1": steps.length })}</p>
      <div aria-live="polite" className="grid gap-2">
        <h2 className="flex items-center gap-2 text-lg font-black"><Icon className="size-5 text-primary" aria-hidden />{tx(title)}</h2>
        <p className="text-sm font-semibold">{tx(text)}</p>
        {href && <Link href={href} className="w-fit text-sm font-bold text-primary underline underline-offset-4">{link && tx(link)}</Link>}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {!last && <Button variant="ghost" onClick={() => setStep(null)}>{tx("Átugrom")}</Button>}
        <Button onClick={() => setStep(last ? null : step + 1)}>{last ? tx("Értem") : tx("Tovább")}</Button>
      </div>
    </Card>
  );
}
