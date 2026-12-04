"use client";

import { Button } from "@/components/ui/button";
import { useAppNavigate } from "@/lib/useAppNavigate";
import { Home } from "lucide-react";
import ScratchedDisc from "@/components/ScratchedDisc";
import { useT } from "@/lib/i18n/client";

export default function ErrorClient() {
  const tx = useT();
  const navigate = useAppNavigate();

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center animate-pop-in-slow">
      <ScratchedDisc />

      <div className="flex max-w-sm flex-col gap-2">
        <h1 className="text-2xl font-black tracking-tight text-foreground">{tx("Hiba történt")}</h1>
        <p className="text-sm font-semibold text-muted-foreground">
          {tx("A játék megszakadt. A főoldalról újra elindíthatod.")}
        </p>
      </div>

      <Button type="button" size="lg" onClick={() => navigate("/")} className="transition-transform hover:scale-[1.02]">
        <Home className="size-4" />
        {tx("Vissza a főoldalra")}
      </Button>
    </div>
  );
}
