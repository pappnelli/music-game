"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { SongRow } from "@/db/schema";
import { Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { useT } from "@/lib/i18n/client";

interface DeleteSongDialogProps {
  song: SongRow | null;
  onClose: () => void;
  onDeleted: (id: string) => void;
}

export default function DeleteSongDialog({ song, onClose, onDeleted }: DeleteSongDialogProps) {
  const tx = useT();
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  if (!song) return null;

  async function handleDelete() {
    if (!song || isDeleting) return;
    setIsDeleting(true);
    setError(null);

    try {
      const response = await fetch(`/api/backstage/songs/${song.id}`, { method: "DELETE" });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setError(body?.error ?? tx("Valami hiba történt."));
        return;
      }
      onDeleted(song.id);
    } catch {
      setError(tx("Nem sikerült elérni a szervert. Próbáld újra."));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <Dialog open={!!song} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-destructive bg-destructive/10 shadow-[0_3px_0_0_color-mix(in_oklch,var(--destructive),black_25%)]">
              <Trash2 className="size-4 text-destructive" />
            </span>
            {tx("Dal törlése")}
          </DialogTitle>
        </DialogHeader>

        <p className="text-sm font-medium text-muted-foreground">
          {tx("Biztosan törlöd a katalógusból ezt a dalt? „{0}” – {1}. A törlés nem vonható vissza.", { "0": song.title, "1": song.artist })}
        </p>

        {error && <p className="text-sm font-semibold text-destructive">{error}</p>}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={isDeleting}>
            {tx("Mégse")}
          </Button>
          <Button type="button" variant="destructive" onClick={handleDelete} disabled={isDeleting}>
            {isDeleting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
            {tx("Törlés")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
