"use client";

import { useEffect, useState, type FormEvent } from "react";
import AppShell from "@/components/shell/AppShell";
import { scrollColumn, stagger } from "@/components/layout/split-view";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { SongRow } from "@/db/schema";
import { reviewDecision, sameRecording, spotifyTrackId, type SongReport } from "@/lib/songReports";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import SongFormDialog, { type SongEditTarget } from "./SongFormDialog";

/** A report's `current` is the live catalog row; it also carries genres when the API sends them. */
type CurrentSong = NonNullable<SongReport["current"]> & { genres?: string[] };
type Report = Omit<SongReport, "current"> & { current: CurrentSong | null };

function ReportRow({ report, index, resolve, editable, onEdit }: {
  report: Report; index: number; editable: boolean;
  resolve: (id: string, form?: FormData) => Promise<void>; onEdit: (report: Report) => void;
}) {
  const tx = useT();
  const { recording, current } = report;
  const shown = current ?? recording;
  const canApprove = current && sameRecording(current, recording);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "dismiss"
      ? undefined : new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try { await resolve(report.id, form); }
    catch (err) { setError(err instanceof Error ? err.message : tx("Nem sikerült menteni a döntést.")); }
    finally { setBusy(false); }
  }
  return (
    <Card className="gap-4 p-5 animate-item-in" style={stagger(index)}>
      <div>
        <p className="text-xs font-black uppercase tracking-wide text-primary">{report.kind === "year" ? tx("Hibás évszám") : tx("Hibás dalváltozat")}</p>
        <h2 className="text-lg font-black">{shown.artist} – {shown.title}</h2>
        <p>{tx("Daltár a jelzéskor · {0}{1}", { "0": recording.year, "1": recording.album ? " · " + recording.album : "" })}</p>
        <p>{tx("Játékban megjelent év · {0}", { "0": report.heardYear })}</p>
        {report.heardSpotifyId && <a className="break-all underline" href={`https://open.spotify.com/track/${report.heardSpotifyId}`} target="_blank" rel="noreferrer">{tx("A játékban használt felvétel megnyitása")}</a>}
      </div>
      <p className="whitespace-pre-wrap wrap-anywhere rounded-lg bg-muted p-3"><strong>{tx("Indoklás")}</strong><br />{report.reason}</p>
      {editable && current && (
        <Button type="button" variant="outline" className="w-fit" onClick={() => onEdit(report)}>{tx("Dal szerkesztése")}</Button>
      )}
      <form className="grid gap-3" onSubmit={review}>
        {canApprove ? (
          <>
            <label className="grid gap-1 text-sm font-bold">{tx("Helyes évszám")}
              <Input name="year" type="number" defaultValue={current.year} required />
            </label>
            {report.kind === "recording" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm font-bold">{tx("Előadó")}<Input name="artist" defaultValue={current.artist} maxLength={250} required /></label>
                <label className="grid gap-1 text-sm font-bold">{tx("Cím")}<Input name="title" defaultValue={current.title} maxLength={250} required /></label>
                <label className="grid gap-1 text-sm font-bold">{tx("Album")}<Input name="album" defaultValue={current.album ?? ""} maxLength={250} /></label>
                <label className="grid gap-1 text-sm font-bold">{tx("Spotify-azonosító vagy -link")}<Input name="spotifyId" defaultValue={current.spotifyId ?? ""} required /></label>
              </div>
            )}
          </>
        ) : <p>{tx("A daltár időközben megváltozott. Ellenőrizd a felvételt a daltárban.")}</p>}
        {error && <p role="alert">{error}</p>}
        <div className="flex flex-wrap gap-3">
          {canApprove && <Button type="submit" disabled={busy}>{tx("Javítás jóváhagyása")}</Button>}
          <Button type="submit" value="dismiss" formNoValidate variant="outline" disabled={busy}>{tx("Jelzés lezárása")}</Button>
        </div>
      </form>
    </Card>
  );
}

export default function ReportsClient({ sample }: { sample?: Report[] }) {
  const tx = useT();
  const [reports, setReports] = useState<Report[] | null>(sample ?? null);
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [genres, setGenres] = useState<string[]>([]);
  const [editTarget, setEditTarget] = useState<SongEditTarget | null>(null);

  useEffect(() => {
    if (sample) return;
    const controller = new AbortController();
    fetch("/api/backstage/reports", { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error();
        setReports(await response.json());
      }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [sample, attempt]);

  /** Opens the shared song editor for the reported song. The catalog's genre list is fetched once,
   * on the first click, because the editor offers every genre in the catalog. */
  async function openEdit(report: Report) {
    const current = report.current;
    if (!current) return;
    let allGenres = genres;
    if (allGenres.length === 0) {
      try {
        const response = await fetch("/api/backstage/songs", { cache: "no-store" });
        if (!response.ok) throw new Error();
        const catalog = (await response.json()) as SongRow[];
        allGenres = Array.from(new Set(catalog.flatMap(song => song.genres))).sort((a, b) => a.localeCompare(b));
        setGenres(allGenres);
      } catch {
        setNotice(tx("Nem sikerült betölteni a daltárat."));
        return;
      }
    }
    setEditTarget({
      id: report.songId, title: current.title, artist: current.artist, year: current.year,
      album: current.album, spotifyId: current.spotifyId, genres: current.genres ?? [],
    });
  }

  /** Shows the saved song in its report row(s) without reloading the list. */
  function handleSaved(song: SongRow) {
    setReports(rows => rows?.map(row => row.songId === song.id ? {
      ...row, current: { title: song.title, artist: song.artist, year: song.year, album: song.album, spotifyId: song.spotifyId, genres: song.genres },
    } : row) ?? null);
    setEditTarget(null);
    setNotice(tx("Dal mentve. A jelzés lezárásához használd a gombot."));
  }

  async function resolve(id: string, form?: FormData) {
    const report = reports?.find(row => row.id === id);
    const current = report?.current;
    const input = form && current ? {
      id, action: "approve", year: Number(form.get("year")),
      title: form.get("title") ?? current.title, artist: form.get("artist") ?? current.artist,
      album: form.get("album") ?? current.album ?? "",
      spotifyId: spotifyTrackId(String(form.get("spotifyId") ?? current.spotifyId ?? "")) ?? "",
    } : { id, action: "dismiss" };
    const decision = reviewDecision.safeParse(input);
    if (!decision.success) throw new Error(tx("Ellenőrizd a javítás adatait."));
    if (sample && decision.data.action === "approve" && decision.data.year === current?.year)
      throw new Error(tx("Add meg a javított évszámot."));
    if (!sample) {
      const response = await fetch("/api/backstage/reports", { method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(decision.data) });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? tx("Nem sikerült menteni a döntést."));
    }
    setReports(rows => rows?.filter(row => row.id !== id) ?? []);
    setNotice(form ? (sample ? tx("A mintajavítás mentve. Új évszám · {0}", { "0": input.year }) : tx("Javítás mentve. Az új játékok ezt az adatot használják.")) : tx("Jelzés lezárva."));
  }

  return (
    <AppShell focus fill width="hub" title={tx("Backstage · Jelzések")}
      back={sample ? "/demo" : "/backstage"} backLabel={sample ? tx("Vissza a Bemelegítéshez") : tx("Vissza a daltárhoz")}>
      <div className={cn(scrollColumn, "flex flex-col gap-(--page-gap) fit:flex-1")}>
        {sample && <p className="text-sm font-bold">{tx("Bemutató fiktív adatokkal. A döntés csak ezen a képernyőn jelenik meg.")}</p>}
        {notice && <p role="status">{notice}</p>}
        {failed ? (
          <div role="alert" className="grid gap-2">
            <p>{tx("Nem sikerült betölteni a jelzéseket.")}</p>
            <Button variant="outline" className="w-fit" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>{tx("Újrapróbálás")}</Button>
          </div>
        ) : reports === null ? <p role="status">{tx("Jelzések betöltése…")}</p> : reports.length === 0 ? <p>{tx("Nincs feldolgozásra váró jelzés.")}</p> :
          <div className="grid items-start gap-(--page-gap) lg:grid-cols-2 3xl:grid-cols-3">
            {reports.map((report, index) => <ReportRow key={report.id} report={report} index={index} resolve={resolve} editable={!sample} onEdit={openEdit} />)}
          </div>}
      </div>
      {!sample && <SongFormDialog target={editTarget} allGenres={genres} onClose={() => setEditTarget(null)} onSaved={handleSaved} />}
    </AppShell>
  );
}
