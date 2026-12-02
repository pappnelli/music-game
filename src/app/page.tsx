import HomeClient from "./HomeClient";
import { ReduxProvider } from "@/components/ReduxProvider";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    description: msg("Hallgasd meg a dalt, és tedd a helyére az idővonalon. Szólóban és csapatokkal."),
    alternates: { canonical: "/" },
  });
}

export default function HomePage() {
  // Feature flags reach the home page through the root layout's NavFlagsProvider.
  return <ReduxProvider><HomeClient /></ReduxProvider>;
}
