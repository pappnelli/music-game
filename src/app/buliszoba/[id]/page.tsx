import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Providers } from "@/components/Providers";
import RoomClient from "../RoomClient";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Csatlakozás a buliszobához"),
    description: msg("Csatlakozz a csapatoddal a zenei bulihoz."),
    robots: { index: false, follow: false },
  });
}

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  if (process.env.ENABLE_PARTY_ROOMS === "false") notFound();
  const { id } = await params;
  return <Suspense><Providers><RoomClient key={id} id={id} /></Providers></Suspense>;
}
