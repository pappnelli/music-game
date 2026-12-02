import EndClient from "./EndClient";
import { ReduxProvider } from "@/components/ReduxProvider";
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
  return <ReduxProvider><EndClient /></ReduxProvider>;
}
