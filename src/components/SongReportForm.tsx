"use client";

import { useState, type FormEvent } from "react";
import { Bug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { Song } from "@/lib/store/gameSlice";
import { useT } from "@/lib/i18n/client";

export default function SongReportForm({ song, hidden = false }: {
  song: Song;
  /** The song is still being guessed: the dialog must not name it or its year. */
  hidden?: boolean;
}) {
  const tx = useT();
  const [notice, setNotice] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const title = hidden ? tx("Hiba jelzése") : tx("Felvételi hiba jelzése");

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
      <DialogTrigger asChild><Button variant="ghost" size="sm"><Bug />{sent ? tx("Jelzés elküldve") : title}</Button></DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto text-left">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{hidden ? tx("A most szóló dalról küldesz jelzést. A megfejtést itt sem mutatjuk.") : `${song.artist} – ${song.title} (${song.year})`}</DialogDescription>
        {sent ? <p role="status">{tx("Köszönjük! A szerkesztő megkapta a jelzést.")}</p> : (
          <form className="grid gap-4" onSubmit={submit}>
            <Field label={tx("Hiba típusa")}>
              <Select name="kind" defaultValue={hidden ? "recording" : undefined} options={[
                { value: "year", label: tx("Hibás évszám") },
                { value: "recording", label: tx("Hibás dalváltozat") },
              ]} />
            </Field>
            <Field label={tx("Indoklás")}>
              <Textarea name="reason" required maxLength={500} rows={3}
                placeholder={hidden ? tx("Írd le, mi a baj: nem szól, más dal szól, rossz a változat…") : tx("Írd le a helyes évszámot vagy változatot. Forrást is megadhatsz.")} />
            </Field>
            {notice && <p role="alert">{notice}</p>}
            <Button type="submit" disabled={pending}>{pending ? tx("Küldés…") : tx("Jelzés küldése")}</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
