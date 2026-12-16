import { Suspense } from "react";
import SoloClient from "./SoloClient";
import { Providers } from "@/components/Providers";
import { SpotifyPlayerProvider } from "@/components/SpotifyPlayerProvider";
import AppShell from "@/components/shell/AppShell";
import { getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Szóló"),
    description: msg("Egyéni zenei idővonaljáték: tedd helyükre a dalokat."),
  });
}

export default async function SoloPage() {
  const tx = await getT();
  return (
    <AppShell title={tx("Szóló")} help="solo" width="wide" back="/" backLabel={tx("Vissza a főoldalra")}>
      <Suspense fallback={<p role="status">{tx("Szóló betöltése…")}</p>}>
        <Providers><SpotifyPlayerProvider active>
          <SoloClient catalogEnabled={process.env.ENABLE_SOLO_SPOTIFY_CATALOG === "true"} />
        </SpotifyPlayerProvider></Providers>
      </Suspense>
    </AppShell>
  );
}
