"use client";

import { ShortcutTable } from "@/components/help/HelpContent";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Keyboard } from "lucide-react";
import { useT } from "@/lib/i18n/client";

export default function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const tx = useT();
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-primary/10 shadow-[0_3px_0_0_color-mix(in_oklch,var(--primary),black_25%)]">
              <Keyboard className="size-4 text-primary" aria-hidden />
            </span>
            {tx("Billentyűparancsok")}
          </DialogTitle>
          <DialogDescription className="font-medium">
            {tx("Szövegmezőben és nyitott ablakban nem működnek. Ha Tabbal egy gombra léptél, a Szóköz és az Enter azt a gombot nyomja meg.")}
          </DialogDescription>
        </DialogHeader>
        <ShortcutTable />
      </DialogContent>
    </Dialog>
  );
}
