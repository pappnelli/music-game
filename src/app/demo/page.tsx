import DemoClient from "./DemoClient";
import { Collapsible } from "@/components/ui/collapsible";
import AppShell from "@/components/shell/AppShell";
import { scrollColumn } from "@/components/layout/split-view";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Bemelegítés"),
    description: msg("Háromdalos zenei bemelegítés regisztráció nélkül."),
  });
}

export default async function DemoPage() {
  const tx = await getT();
  return (
    <AppShell title={tx("Bemelegítés")} help="demo" width="wide" fill back="/" backLabel={tx("Vissza a főoldalra")}>
      {/* On a low laptop screen the text example does not fit under the game: this column scrolls, not the page. */}
      <div className={cn(scrollColumn, "flex flex-col gap-(--page-gap) fit:flex-1")}>
        <DemoClient />
        <Collapsible title={tx("Hogyan működik? Szöveges példa")} className="rounded-lg border-2 border-border bg-card px-4 py-2 text-sm">
          <p>{tx("Ha a két ismert év 1960 és 1980, egy 1972-es dal közéjük kerül. A helyes tipp egy pontot ér, és új évvel bővíti az idővonalat. Téves tipp után is folytatódik a játék.")}</p>
        </Collapsible>
      </div>
    </AppShell>
  );
}
