"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/use-toast";
import { playerHome } from "@/lib/playerClient";
import { correctRound, updateSongDetails, type Song } from "@/lib/store/gameSlice";
import { useAppDispatch, useAppStore } from "@/lib/store/hooks";
import { PencilLine } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useT } from "@/lib/i18n/client";

// Asked once per page load; the server checks the role again on every request.
let adminCheck: Promise<boolean> | null = null;
export function useIsAdmin() {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    let current = true;
    adminCheck ??= playerHome().then((home) => !!home.admin, () => { adminCheck = null; return false; });
    void adminCheck.then((value) => { if (current) setAdmin(value); });
    return () => { current = false; };
  }, []);
  return admin;
}

/** Writes the given fields of a catalogue recording; throws with a message to show. */
export async function saveSongToCatalog(id: string, edited: Partial<Pick<Song, "title" | "artist" | "year">>, tx: ReturnType<typeof useT>) {
  const failed = tx("Nem sikerült módosítani a dalt.");
  // The update replaces the whole record, so the fields not edited here come from the catalogue.
  const list = await fetch("/api/backstage/songs", { cache: "no-store" });
  if (!list.ok) throw new Error((await list.json().catch(() => null))?.error ?? failed);
  const row = ((await list.json()) as { id: string }[]).find((entry) => entry.id === id);
  if (!row) throw new Error(tx("Ez a felvétel már nem található a daltárban."));
  const response = await fetch(`/api/backstage/songs/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...row, ...edited }),
  });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? failed);
}

/** Administrators fix the revealed song in the catalogue and in the running game in one go. */
export default function AdminSongDialog({ song }: { song: Song }) {
  const tx = useT();
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const admin = useIsAdmin();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ title: "", artist: "", year: "" });
  if (!admin) return null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const edited = { title: form.title.trim(), artist: form.artist.trim(), year: Number(form.year) };
      await saveSongToCatalog(song.id, edited, tx);
      const current = store.getState().game.currentSong;
      if (current?.id === song.id) {
        const yearChanged = current.year !== edited.year;
        const verdict = store.getState().game.roundWinnerId;
        dispatch(updateSongDetails({ ...current, ...edited }));
        // A fixed spelling must not undo a verdict the table has set by hand.
        if (!yearChanged) dispatch(correctRound({ winnerId: verdict }));
      }
      setOpen(false);
      toast(tx("A dal javítva."));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : tx("Nem sikerült módosítani a dalt."));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => {
      setOpen(next);
      if (next) { setError(""); setForm({ title: song.title, artist: song.artist, year: String(song.year) }); }
    }}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm"><PencilLine />{tx("Dal javítása")}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto text-left">
        <DialogTitle>{tx("Dal javítása")}</DialogTitle>
        <DialogDescription>{tx("A módosítás a daltárba és a futó játékba is bekerül.")}</DialogDescription>
        <form className="grid gap-4" onSubmit={submit}>
          <Field label={tx("Dalcím")}>
            <Input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
          </Field>
          <Field label={tx("Előadó")}>
            <Input required value={form.artist} onChange={(event) => setForm({ ...form, artist: event.target.value })} />
          </Field>
          <Field label={tx("Évszám")}>
            <Input required inputMode="numeric" maxLength={4} value={form.year} onChange={(event) => setForm({ ...form, year: event.target.value.replace(/\D/g, "") })} />
          </Field>
          {error && <p role="alert" className="text-sm font-bold text-destructive">{error}</p>}
          <Button type="submit" disabled={pending}>{pending ? tx("Mentés…") : tx("Módosítások mentése")}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
