import { notFound } from "next/navigation";
import AppShell from "@/components/shell/AppShell";
import PlayerProfileForm from "./PlayerProfileForm";
import { getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";
import { googleConfigured } from "@/lib/server/gameAuth";
import { playerMailConfigured } from "@/lib/server/playerMail";

export function generateMetadata() {
  return localizedMetadata({ title: msg("Játékprofil"), robots: { index: false, follow: false } });
}

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ token?: string | string[]; error?: string | string[] }> }) {
  const tx = await getT();
  if (process.env.ENABLE_PLAYER_PROFILES === "false") notFound();
  const { token, error } = await searchParams;
  return <AppShell title={tx("Játékprofil")} width="hub" fill>
    <PlayerProfileForm resetToken={typeof token === "string" && /^[\w-]{16,128}$/.test(token) ? token : undefined}
      invalidLink={error === "INVALID_TOKEN"} googleFailed={!!error && error !== "INVALID_TOKEN"} google={googleConfigured()} mail={playerMailConfigured()} />
  </AppShell>;
}
