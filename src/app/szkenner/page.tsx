import { Suspense } from "react";
import AppShell from "@/components/shell/AppShell";
import { Providers } from "@/components/Providers";
import { SpotifyPlayerProvider } from "@/components/SpotifyPlayerProvider";
import { getT, localizedMetadata } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/core";
import ScannerClient from "./ScannerClient";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Beolvasás"),
    description: msg("Olvasd be egy dal Spotify QR-kódját, és a zene elindul a telefonodról."),
  });
}

export default async function ScannerPage() {
  const tx = await getT();
  return (
    <AppShell title={tx("Beolvasás")}>
      <Suspense fallback={<p role="status">{tx("Betöltés…")}</p>}>
        <Providers><SpotifyPlayerProvider active><ScannerClient /></SpotifyPlayerProvider></Providers>
      </Suspense>
    </AppShell>
  );
}
