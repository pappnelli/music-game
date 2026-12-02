"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import HelpContent from "./HelpContent";
import { helpModes, type HelpMode } from "./helpModes";
import { useT } from "@/lib/i18n/client";

/**
 * The "?" button of the game screens. The help opens over the running game, which stays mounted,
 * so nothing is lost. The link to the full help page opens in a new tab for the same reason.
 */
export default function HelpDialog({ mode }: { mode: HelpMode }) {
  const tx = useT();
  const [open, setOpen] = useState(false);
  const title = tx(helpModes[mode].title);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0" aria-label={tx("Súgó · {0}", { "0": title })}>
          <CircleHelp className="size-5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5 pr-8">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-primary/10 shadow-[0_3px_0_0_color-mix(in_oklch,var(--primary),black_25%)]">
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
