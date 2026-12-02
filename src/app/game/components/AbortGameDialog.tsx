"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LogOut } from "lucide-react";
import { useT } from "@/lib/i18n/client";

interface AbortGameDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function AbortGameDialog({ open, onClose, onConfirm }: AbortGameDialogProps) {
  const tx = useT();
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-destructive bg-destructive/10 shadow-[0_3px_0_0_color-mix(in_oklch,var(--destructive),black_25%)]">
              <LogOut className="size-4 text-destructive" />
            </span>
            {tx("Parti befejezése")}
          </DialogTitle>
          <DialogDescription className="font-medium">
            {tx("Biztosan befejezed a partit? A jelenlegi állás elvész, és nem lehet folytatni.")}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} autoFocus>
            {tx("Mégse")}
          </Button>
          <Button type="button" variant="destructive" onClick={onConfirm}>
            <LogOut className="size-4" />
            {tx("Befejezés")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
