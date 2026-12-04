import Link from "next/link";
import HelpContent from "@/components/help/HelpContent";
import { helpModes, type HelpMode } from "@/components/help/helpModes";
import AppShell from "@/components/shell/AppShell";
import ReadingLayout from "@/components/layout/reading-layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { navFlags } from "@/lib/server/navFlags";
import { getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Hogyan játssz?"),
    description: msg("A Parti, a Szóló, a Bemelegítés, a Zenepárbaj és a Buliszoba szabályai röviden."),
    alternates: { canonical: "/sugo" },
  });
}

const starts: Record<HelpMode, { href: string; label: string }> = {
  party: { href: "/setup", label: msg("Parti indítása") },
  solo: { href: "/solo", label: msg("Szóló megnyitása") },
  demo: { href: "/demo", label: msg("Bemelegítés indítása") },
  duel: { href: "/zeneparbaj", label: msg("Zenepárbaj megnyitása") },
  room: { href: "/buliszoba", label: msg("Buliszoba megnyitása") },
};

export default async function HelpPage() {
  const tx = await getT();
  const flags = navFlags();
  const modes = (Object.keys(helpModes) as HelpMode[])
    .filter(mode => (mode !== "duel" || flags.duels) && (mode !== "room" || flags.rooms));

  return (
    <AppShell title={tx("Hogyan játssz?")} back="/" backLabel={tx("Vissza a főoldalra")} width="hub" fill>
      <ReadingLayout>
        {modes.map(mode => (
          <section key={mode} id={mode} data-toc aria-labelledby={`${mode}-title`}>
            <Card className="gap-3 p-5">
              <h2 id={`${mode}-title`} className="text-xl font-black">{tx(helpModes[mode].title)}</h2>
              <div className="max-w-[65ch]"><HelpContent mode={mode} /></div>
              <Button asChild className="w-fit"><Link href={starts[mode].href}>{tx(starts[mode].label)}</Link></Button>
            </Card>
          </section>
        ))}
        <p className="text-sm font-semibold">
          {tx("Hangerő, rezgés és animációk:")}{" "}<Link href="/beallitasok" className="text-primary underline underline-offset-4">{tx("Beállítások")}</Link>.
        </p>
      </ReadingLayout>
    </AppShell>
  );
}
