import ErrorClient from "./ErrorClient";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({ title: msg("Hiba"), robots: { index: false, follow: false } });
}

export default function ErrorPage() {
  return <ErrorClient />;
}
