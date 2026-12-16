import AppShell from "@/components/shell/AppShell";
import SettingsTabs from "./SettingsTabs";
import { getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Beállítások"),
    description: msg("Nyelv, téma, hang, értesítések és Spotify."),
    robots: { index: false, follow: false },
  });
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ lap?: string }> }) {
  const tx = await getT();
  const { lap } = await searchParams;
  return (
    <AppShell title={tx("Beállítások")} width="hub" fill>
      <SettingsTabs initial={lap === "ertesitesek" || lap === "spotify" ? lap : "altalanos"} />
    </AppShell>
  );
}
