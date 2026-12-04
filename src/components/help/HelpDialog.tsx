"use client";

import { useRef } from "react";
import Link from "next/link";
import { CircleHelp } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import HelpContent from "./HelpContent";
import { helpModes, type HelpMode } from "./helpModes";
import { useT } from "@/lib/i18n/client";

/**
 * The help of the game screens, opened by the header's "?" control. It opens over the running game,
 * which stays mounted, so nothing is lost. The link to the full help page opens in a new tab for
 * the same reason.
 */
export default function HelpDialog({ mode, open, onOpenChange }: { mode: HelpMode; open: boolean; onOpenChange: (open: boolean) => void }) {
  const tx = useT();
  const title = tx(helpModes[mode].title);
  // There is no DialogTrigger for Radix to return the focus to, so it is remembered here.
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg"
        onOpenAutoFocus={() => { opener.current = document.activeElement as HTMLElement | null; }}
        onCloseAutoFocus={event => {
          event.preventDefault();
          // Opened from the phone menu, whose item is gone by now: back to the menu button.
          const back = opener.current?.isConnected ? opener.current : document.querySelector<HTMLElement>("[data-tool-menu]");
          back?.focus();
        }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5 pr-8">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-primary/10 shadow-press-sm shadow-primary-deep">
              <CircleHelp className="size-4 text-primary" aria-hidden />
            </span>{tx("Hogyan játssz? · {0}", { "0": title })}</DialogTitle>
          <DialogDescription className="sr-only">{tx("A játékmód szabályai. A játék állása megmarad.")}</DialogDescription>
        </DialogHeader>
        <HelpContent mode={mode} />
        <Link href="/sugo" target="_blank" className="justify-self-start text-sm font-bold text-primary underline underline-offset-4">
          {tx("Minden játékmód súgója (új lapon)")}
        </Link>
      </DialogContent>
    </Dialog>
  );
}
