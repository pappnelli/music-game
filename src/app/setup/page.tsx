import SetupClient from "./SetupClient";
import { Providers } from "@/components/Providers";
import { ReduxProvider } from "@/components/ReduxProvider";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Parti beállítása"),
    description: msg("Állítsd össze a csapatokat és a zenét a következő Music Game partihoz."),
  });
}

export default function SetupPage() {
  return <ReduxProvider><Providers><SetupClient /></Providers></ReduxProvider>;
}
