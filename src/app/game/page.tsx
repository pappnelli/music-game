import GameClient from "./GameClient";
import { Suspense } from "react";
import { Providers } from "@/components/Providers";
import { ReduxProvider } from "@/components/ReduxProvider";
import { SpotifyPlayerProvider } from "@/components/SpotifyPlayerProvider";
import { getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({ title: msg("Parti"), robots: { index: false, follow: false } });
}

export default async function GamePage() {
  const tx = await getT();
  return (
    <Suspense fallback={<p role="status" className="p-6">{tx("Játék betöltése…")}</p>}>
      <ReduxProvider>
        <Providers><SpotifyPlayerProvider><GameClient /></SpotifyPlayerProvider></Providers>
      </ReduxProvider>
    </Suspense>
  );
}
