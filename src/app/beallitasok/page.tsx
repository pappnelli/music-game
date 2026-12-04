import AppShell from "@/components/shell/AppShell";
import SettingsForm from "./SettingsForm";
import { getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Beállítások"),
    description: msg("Téma, hangerő, rezgés és animációk ezen az eszközön."),
    robots: { index: false, follow: false },
  });
}

export default async function SettingsPage() {
  const tx = await getT();
  return (
    <AppShell title={tx("Beállítások")} back="/" backLabel={tx("Vissza a főoldalra")} width="hub" fill>
      <SettingsForm />
    </AppShell>
  );
}
