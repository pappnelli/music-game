import { notFound } from "next/navigation";
import AppShell from "@/components/shell/AppShell";
import { duelsEnabled } from "@/lib/server/friends";
import DuelGame from "./DuelGame";
import DuelLobby from "./DuelLobby";
import { Providers } from "@/components/Providers";
import { SpotifyPlayerProvider } from "@/components/SpotifyPlayerProvider";
import { getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Zenepárbaj"),
    description: msg("Ugyanazok a dalok, két játékos: ki rakja jobban sorrendbe?"),
    robots: { index: false, follow: false },
  });
}

export default async function MusicDuelPage({ searchParams }: {
  searchParams: Promise<{ id?: string | string[]; barat?: string | string[] }>;
}) {
  const tx = await getT();
  if (!duelsEnabled()) notFound();
  const { id, barat } = await searchParams;
  const duel = typeof id === "string";
  return <AppShell title={tx("Zenepárbaj")} help="duel" width="wide" back={duel ? "/zeneparbaj" : "/"} backLabel={duel ? tx("Vissza a párbajaimhoz") : tx("Vissza a főoldalra")}>
    {duel ? <Providers><SpotifyPlayerProvider active><DuelGame key={id} id={id} /></SpotifyPlayerProvider></Providers> : <DuelLobby friend={typeof barat === "string" ? barat : ""} />}
  </AppShell>;
}
