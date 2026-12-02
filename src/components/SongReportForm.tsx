"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { Song } from "@/lib/store/gameSlice";
import { useT } from "@/lib/i18n/client";

export default function SongReportForm({ song }: { song: Song }) {
  const tx = useT();
  const [notice, setNotice] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setNotice("");
    try {
      const response = await fetch("/api/song-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ songId: song.id, kind: form.get("kind"), reason: form.get("reason"),
          heardYear: song.year, heardSpotifyId: song.spotifyId ?? null }),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      setSent(true);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : tx("Nem sikerült elküldeni a jelzést."));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild><Button variant="ghost" size="sm">{sent ? tx("Jelzés elküldve") : tx("Felvételi hiba jelzése")}</Button></DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto text-left">
        <DialogTitle>{tx("Felvételi hiba jelzése")}</DialogTitle>
        <DialogDescription>{song.artist} – {song.title} ({song.year})</DialogDescription>
        {sent ? <p role="status">{tx("Köszönjük! A szerkesztő megkapta a jelzést.")}</p> : (
          <form className="grid gap-4" onSubmit={submit}>
            <label className="grid gap-1 text-sm font-bold">{tx("Hiba típusa")}
              <select name="kind" className="min-h-11 rounded-lg border-2 border-border bg-background px-3">
                <option value="year">{tx("Hibás évszám")}</option>
                <option value="recording">{tx("Hibás dalváltozat")}</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm font-bold">{tx("Indoklás")}
              <textarea name="reason" required maxLength={500} rows={3} className="rounded-lg border-2 border-border bg-background p-3"
                placeholder={tx("Írd le a helyes évszámot vagy változatot. Forrást is megadhatsz.")} />
            </label>
            {notice && <p role="alert">{notice}</p>}
            <Button type="submit" disabled={pending}>{pending ? tx("Küldés…") : tx("Jelzés küldése")}</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
