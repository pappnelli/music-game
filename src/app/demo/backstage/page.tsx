import ReportsClient from "../../backstage/components/ReportsClient";
import type { SongReport } from "@/lib/songReports";
import { msg } from "@/lib/i18n/core";
import { getT, localizedMetadata } from "@/lib/i18n/server";


export function generateMetadata() {
  return localizedMetadata({ title: msg("Backstage-bemutató"), robots: { index: false, follow: false } });
}

export default async function BackstageDemo() {
  const tx = await getT();
  const recording = { title: tx("Éjszakai villamos"), artist: tx("Neon Kvartett"), year: 1999, album: tx("Utolsó járat"), spotifyId: null };
  const sample: SongReport[] = [{
    id: "00000000-0000-4000-8000-000000000001",
    songId: "sample-tram",
    kind: "year",
    heardYear: 1999,
    heardSpotifyId: null,
    reason: tx("A mintafelvétel a 2004-es koncertváltozat. Az 1999-es dátum a stúdiófelvételé."),
    recording,
    current: recording,
  }];
  return <ReportsClient sample={sample} />;
}
