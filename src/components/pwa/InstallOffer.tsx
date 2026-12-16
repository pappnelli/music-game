"use client";

import { Download, Share, SquarePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { useInstallOffer } from "@/lib/installPrompt";
import { useT } from "@/lib/i18n/client";

/**
 * A quiet card offering to put the app on the home screen. One click on Android/desktop Chromium,
 * a two-step hint on iOS Safari. Hidden once installed or dismissed;
 * the `permanent` one of the settings stays after a dismissal.
 */
export default function InstallOffer({ permanent }: { permanent?: boolean }) {
  const tx = useT();
  const { mode, install, dismiss } = useInstallOffer(permanent);
  if (!mode) return null;

  return (
    <section aria-label={tx("Telepítés")} className="relative flex shrink-0 items-start gap-3 rounded-lg border-2 border-accent/60 bg-card p-3 pr-11 text-sm font-semibold backdrop-blur-[14px]">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-accent bg-accent/15 text-accent-foreground dark:text-accent">
        <Download className="size-4" aria-hidden />
      </span>
      <div className="grid min-w-0 gap-2">
        <p className="font-black">{tx("Tedd ki a kezdőképernyőre")}</p>
        {mode === "prompt" ? <>
          <p className="text-muted-foreground">{tx("Teljes képernyőn, böngészősáv nélkül indul, mint egy alkalmazás.")}</p>
          <Button size="sm" variant="secondary" className="w-fit" onClick={() => void install()}>
            <Download className="size-4" aria-hidden />{" "}{tx("Telepítés")}
          </Button>
        </> : (
          <p className="text-muted-foreground">
            {tx("Koppints a")}{" "}<Share className="inline size-4 align-text-bottom text-foreground" aria-label={tx("Megosztás")} /> <b className="text-foreground">{tx("Megosztás")}</b>{" "}{tx("gombra, majd a")}{" "}<SquarePlus className="inline size-4 align-text-bottom text-foreground" aria-hidden /> <b className="text-foreground">{tx("Főképernyőhöz adás")}</b>{" "}{tx("pontra.")}
          </p>
        )}
      </div>
      {!permanent && <IconButton size="icon-sm" className="absolute top-1.5 right-1.5" label={tx("Telepítési ajánlat elrejtése")} onClick={dismiss}>
        <X className="size-4" />
      </IconButton>}
    </section>
  );
}
