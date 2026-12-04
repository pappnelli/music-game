"use client";

import AppBackground from "@/components/AppBackground";
import { Button } from "@/components/ui/button";
import { useAppNavigate } from "@/lib/useAppNavigate";
import { Home } from "lucide-react";
import ScratchedDisc from "@/components/ScratchedDisc";
import { useT } from "@/lib/i18n/client";

export default function NotFoundClient() {
  const tx = useT();
  const navigate = useAppNavigate();

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-5 overflow-hidden px-6 text-center">
      <AppBackground />

      <ScratchedDisc />

      <div className="relative z-10 flex max-w-sm flex-col gap-2">
        <h1 className="text-2xl font-black tracking-tight text-foreground">
          <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">404</span>{" "}{tx("— Az oldal nem található")}
        </h1>
        <p className="text-sm font-semibold text-muted-foreground">
          {tx("Innen a főoldalra visszatérve folytathatod a játékot.")}
        </p>
      </div>

      <Button type="button" size="lg" onClick={() => navigate("/")} className="relative z-10 transition-transform hover:scale-[1.02]">
        <Home className="size-4" />
        {tx("Vissza a főoldalra")}
      </Button>
    </div>
  );
}
