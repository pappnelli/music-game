import { notFound } from "next/navigation";
import { Providers } from "@/components/Providers";
import RoomSetup from "./RoomSetup";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Buliszoba"),
    description: msg("Közös kijelző, telefonos csapatok: indíts zenei bulit."),
  });
}

export default function RoomSetupPage() {
  if (process.env.ENABLE_PARTY_ROOMS === "false") notFound();
  return <Providers><RoomSetup /></Providers>;
}
