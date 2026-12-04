import { notFound } from "next/navigation";
import { duelsEnabled, friendsEnabled } from "@/lib/server/friends";
import AppShell from "@/components/shell/AppShell";
import FriendsClient from "./FriendsClient";
import { getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Barátok"),
    description: msg("Gyűjtsd össze a Music Game barátaidat, és játsszatok együtt."),
    robots: { index: false, follow: false },
  });
}

export default async function FriendsPage() {
  const tx = await getT();
  if (!friendsEnabled()) notFound();
  return <AppShell title={tx("Barátok")} width="hub" fill><FriendsClient showDuels={duelsEnabled()} /></AppShell>;
}
