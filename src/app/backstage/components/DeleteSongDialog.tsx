"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { SongRow } from "@/db/schema";
import { Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { toast } from "@/components/ui/use-toast";
import { undoable } from "@/lib/undoable";

interface DeleteSongDialogProps {
  song: SongRow | null;
  onClose: () => void;
  onDeleted: (id: string) => void;
  /** The deletion was taken back or failed: the song belongs in the list again. */
  onRestore: (song: SongRow) => void;
}

export default function DeleteSongDialog({ song, onClose, onDeleted, onRestore }: DeleteSongDialogProps) {
  const tx = useT();
  if (!song) return null;

  function handleDelete(target: SongRow) {
    const fail = (message: string) => { onRestore(target); toast(message); };
    onDeleted(target.id);
    undoable({
      text: tx("{0} törölve.", { "0": target.title }),
      label: tx("Visszavonás"),
      undo: () => onRestore(target),
      commit: () => void fetch(`/api/backstage/songs/${target.id}`, { method: "DELETE", keepalive: true })
        .then(async response => {
          if (response.ok) return;
          const body = await response.json().catch(() => null);
          fail(body?.error ?? tx("Valami hiba történt."));
        })
        .catch(() => fail(tx("Nem sikerült elérni a szervert. Próbáld újra."))),
    });
  }

  return (
    <Dialog open={!!song} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-destructive bg-destructive/10 shadow-press-sm shadow-destructive-deep">
              <Trash2 className="size-4 text-destructive" />
            </span>
            {tx("Dal törlése")}
          </DialogTitle>
        </DialogHeader>

        <p className="text-sm font-semibold text-muted-foreground">
          {tx("Biztosan törlöd a katalógusból ezt a dalt? „{0}” – {1}.", { "0": song.title, "1": song.artist })}
        </p>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {tx("Mégse")}
          </Button>
          <Button type="button" variant="destructive" onClick={() => handleDelete(song)}>
            <Trash2 className="size-4" />
            {tx("Törlés")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
