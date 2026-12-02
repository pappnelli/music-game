import DemoClient from "./DemoClient";
import AppShell from "@/components/shell/AppShell";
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
    <AppShell title={tx("Bemelegítés")} help="demo" back="/" backLabel={tx("Vissza a főoldalra")}>
      <DemoClient />
      <details className="rounded-lg border-2 border-border bg-card p-4 text-sm">
        <summary className="cursor-pointer font-bold">{tx("Hogyan működik? Szöveges példa")}</summary>
        <p className="mt-3">{tx("Ha a két ismert év 1960 és 1980, egy 1972-es dal közéjük kerül. A helyes tipp egy pontot ér, és új évvel bővíti az idővonalat. Téves tipp után is folytatódik a játék.")}</p>
      </details>
    </AppShell>
  );
}
