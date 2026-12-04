import { notFound } from "next/navigation";
import AppShell from "@/components/shell/AppShell";
import { friendsEnabled } from "@/lib/server/friends";
import DeckLibrary from "./DeckLibrary";
import { getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Lejátszási listák"),
    description: msg("Zenei lejátszási listák a Music Game idővonaljátékhoz."),
    robots: { index: false, follow: false },
  });
}

export default async function DeckDraftPage({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
  const tx = await getT();
  const importEnabled = process.env.ENABLE_DECK_IMPORT !== "false";
  const profiles = process.env.ENABLE_PLAYER_PROFILES !== "false";
  if (!importEnabled && !profiles) notFound();
  const { id } = await searchParams;
  return <AppShell title={tx("Lejátszási listák")} back={id ? "/paklik" : undefined} backLabel={tx("Vissza a listákhoz")} width="hub" fill>
    <DeckLibrary profiles={profiles} importEnabled={importEnabled} friends={friendsEnabled()} />
  </AppShell>;
}
