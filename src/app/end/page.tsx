import EndClient from "./EndClient";
import { ReduxProvider } from "@/components/ReduxProvider";
import { Providers } from "@/components/Providers";
import { SpotifyPlayerProvider } from "@/components/SpotifyPlayerProvider";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Eredmény"),
    description: msg("A zenei idővonaljáték végeredménye."),
    robots: { index: false, follow: false },
  });
}

export default function EndPage() {
  return <ReduxProvider>
    <Providers><SpotifyPlayerProvider><EndClient /></SpotifyPlayerProvider></Providers>
  </ReduxProvider>;
}
