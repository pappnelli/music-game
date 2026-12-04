"use client";

import { Disc3 } from "lucide-react";
import { msg } from "@/lib/i18n/core";
import { useT } from "@/lib/i18n/client";

interface NavigationLoadingOverlayProps {
  message?: string;
}

export default function NavigationLoadingOverlay({ message = msg("Betöltés…") }: NavigationLoadingOverlayProps) {
  const tx = useT();
  return (
    <div className="fixed inset-0 z-[100] flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <Disc3 className="size-14 animate-spin [animation-duration:1.4s] text-primary" />
      <p className="text-sm font-bold tracking-wide text-muted-foreground uppercase">{tx(message)}</p>
    </div>
  );
}
