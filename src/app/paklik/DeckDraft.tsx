"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import VirtualList from "@/components/VirtualList";
import { Check, Download, ListPlus, Music, Plus, Replace, Trash2 } from "lucide-react";
import { Select } from "@/components/ui/select";
import { CheckboxField } from "@/components/ui/checkbox";
import { Input, Textarea } from "@/components/ui/input";
import { parsePastedSongs, readSongImport, reviewImport, type ImportMatch, type ImportRow } from "@/lib/deckImport";
import { loadSongs } from "@/lib/songLoader";
import { downloadCsv, songsToCsv } from "@/lib/deckExport";
import { splitSpotifyLines, spotifyTrackId } from "@/lib/spotifyLinks";
import { playerApi, playerHome, messageOf } from "@/lib/playerClient";
import { deckSchema, playlistMax, type DeckView, type DeckContent, type ShelfDeck } from "@/lib/playerTypes";
import FieldError from "@/components/FieldError";
import type { Song } from "@/lib/store/gameSlice";
import { warmupDeck } from "@/lib/warmupDeck";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/core";
import { cn } from "@/lib/utils";

type Draft = { name: string; description: string; paste: string; rows: ImportRow[]; selected: Record<number, string>;
  memories?: Record<string, string>; label?: DeckContent["label"] };
const storageKey = "music-game:guest-deck-draft:v1";
const emptyDraft: Draft = { name: "", description: "", paste: "", rows: [], selected: {} };
const subscribe = () => () => {};

/** A Spotify track the catalog does not know yet: the player checks its year, then it joins the public catalog. */
function PublishSong({ row, onAdded }: { row: ImportRow; onAdded: (song: Song) => void }) {
  const tx = useT();
  const [year, setYear] = useState(row.year);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function add() {
    setBusy(true);
    setError("");
    try {
      const { song } = await playerApi<{ song: Song }>("decks/spotify", { action: "publish", link: row.spotifyId, year: Number(year) });
      onAdded(song);
    } catch (e) { setError(messageOf(e)); setBusy(false); }
  }
  return <div className="flex min-w-0 items-center gap-1" title={error || tx("A dal mindenkinek megjelenik a daltárban. Ellenőrizd az évszámot: a Spotify az album évét adja.")}>
    <Input className="w-20 shrink-0" inputMode="numeric" maxLength={4} aria-label={tx("Megjelenési év")} aria-invalid={!!error}
      value={year} onChange={event => setYear(event.target.value)} />
    <Button variant="outline" className="min-w-0" disabled={busy || !/^\d{4}$/.test(year)} onClick={() => void add()}>
      <span className="truncate">{error || tx("Hozzáadás a daltárhoz")}</span>
    </Button>
  </div>;
}
const statuses: Record<NonNullable<ImportMatch["issue"]>, string> = {
  "missing-year": msg("Hiányzó évszám"),
  "year-mismatch": msg("Eltérő évszám"),
  ambiguous: msg("Több lehetséges felvétel"),
  unmatched: msg("Nincs katalógustalálat"),
  duplicate: msg("Ismétlés"),
  unplayable: msg("A katalógustételhez nincs lejátszási forrás"),
};

function readDraft(): Draft {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null") as Draft | null;
    if (saved && Array.isArray(saved.rows) && saved.selected) return { ...emptyDraft, ...saved };
  } catch {
    // The draft editor remains available with a blank form.
  }
  return emptyDraft;
}

type EditorProps = { saved?: DeckView; signedIn: boolean; profiles?: boolean; importEnabled: boolean };
function DraftEditor({ saved, signedIn, profiles = true, importEnabled }: EditorProps) {
  const tx = useT();
  const [draft, setDraft] = useState<Draft>(() => saved ? {
    name: saved.name, description: saved.description, label: saved.label, paste: "",
    rows: (saved.entries ?? []).map(({ id }) => {
      const song = saved.songs.find(song => song.id === id);
      return { artist: song?.artist ?? "", title: song?.title ?? id, year: String(song?.year ?? "") };
    }),
    selected: Object.fromEntries((saved.entries ?? []).map((e, i) => [i, e.id])),
    memories: Object.fromEntries((saved.entries ?? []).map(e => [e.id, e.memory])),
  } : readDraft());
  /** The draft as it is now, for an undo that is pressed after further edits. */
  const latest = useRef(draft);
  useEffect(() => { latest.current = draft; }, [draft]);
  const [saving, setSaving] = useState(false);
  const [catalog, setCatalog] = useState<Song[]>(warmupDeck);
  const [catalogError, setCatalogError] = useState(false);
  const [ready, setReady] = useState(false);
  const [retry, setRetry] = useState(0);
  const [fileError, setFileError] = useState("");
  const [exported, setExported] = useState("");
  const [reading, setReading] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState<number | null>(null);
  const [pending, setPending] = useState<ImportRow[] | null>(null);
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [browsing, setBrowsing] = useState(false);
  const [ownDecks, setOwnDecks] = useState<ShelfDeck[]>([]);
  const [target, setTarget] = useState("");
  const canAppend = signedIn && profiles && !saved;
  useEffect(() => {
    if (!canAppend) return;
    let mounted = true;
    void playerHome().then(home => {
      if (mounted) setOwnDecks(home.decks.filter(deck => deck.shelf === "own" || deck.shelf === "shared"));
    }).catch(() => {});
    return () => { mounted = false; };
  }, [canAppend]);

  useEffect(() => {
    let mounted = true;
    void loadSongs().then((songs) => {
      if (mounted) setCatalog([...warmupDeck, ...songs]);
    }).catch(() => {
      if (mounted) setCatalogError(true);
    }).finally(() => {
      if (mounted) setReady(true);
    });
    return () => { mounted = false; };
  }, [retry]);

  const matches = useMemo(() => reviewImport(draft.rows, catalog, draft.selected), [draft.rows, draft.selected, catalog]);
  const pendingMatches = useMemo(() => pending ? reviewImport(pending, catalog, {}) : [], [pending, catalog]);
  const currentIds = new Set(matches.flatMap(({ song, issue }) => song && issue !== "duplicate" ? [song.id] : []));
  const pendingIds = new Set(pendingMatches.flatMap(({ song }) => song ? [song.id] : []));
  const duplicates = matches.filter(({ issue }) => issue === "duplicate").length;
  const playable = matches.filter(({ issue }) => !issue).length;
  const search = query.trim().toLowerCase();
  const rows = matches.map((match, index) => ({ ...match, index })).filter(match => !onlyProblems || !!match.issue);

  // Why saving is not possible yet, in words, instead of a button that just stays grey.
  const named = deckSchema.pick({ name: true, description: true }).safeParse(draft);
  const nameError = named.error?.issues.find(issue => issue.path[0] === "name");
  const descriptionError = named.error?.issues.find(issue => issue.path[0] === "description");
  const problems = [
    nameError && tx(nameError.message),
    descriptionError && tx(descriptionError.message),
    !playable && tx("A listában legyen legalább egy játszható dal."),
    playable > 0 && playable !== matches.length && tx("{0} sort még egyeztetni vagy törölni kell.", { "0": matches.length - playable }),
    pending && tx("Döntsd el az újraimportálást: csere vagy mégse."),
  ].filter(Boolean) as string[];

  const results = search.length >= 2 || browsing
    ? catalog.filter((song) => !search || `${song.artist} ${song.title}`.toLowerCase().includes(search))
    : [];

  function update(value: Draft) {
    setDraft(value);
    if (signedIn) return;
    try {
      if (value === emptyDraft) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, JSON.stringify(value));
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }

  async function saveDeck() {
    if (!signedIn) { location.assign("/profil"); return; }
    setAttempted(true);
    setFileError("");
    if (problems.length) return;
    setSaving(true);
    try {
      const content: DeckContent = { name: draft.name, description: draft.description, label: draft.label ?? "primary",
        entries: matches.flatMap(m => m.song && !m.issue ? [{ id: m.song.id, memory: draft.memories?.[m.song.id] ?? "" }] : []) };
      // A song that came in by Spotify link is public for everyone, also when the database already had it hidden.
      for (const { row, song, issue } of matches) {
        if (issue || !row.spotifyId || !song || song.genres.length || !spotifyTrackId(song.spotifyId)) continue;
        await playerApi("decks/spotify", { action: "publish", link: song.spotifyId, year: song.year }).catch(() => {});
      }
      const result = await playerApi<{ id: string }>("decks", { action: saved ? "save" : "create", id: saved?.id, version: saved?.version, content });
      if (!saved) localStorage.removeItem(storageKey);
      location.assign("/paklik?id=" + result.id);
    } catch (e) { setFileError(messageOf(e)); setSaving(false); }
  }

  /** Adds the playable songs of this draft (an imported export, for example) to the end of a saved list. */
  async function appendToDeck() {
    const songs = [...currentIds].filter(id => matches.some(match => match.song?.id === id && !match.issue));
    if (!songs.length) { setFileError(tx("A listában legyen legalább egy játszható dal.")); return; }
    setSaving(true);
    setFileError("");
    try {
      await playerApi("decks", { action: "append", id: target, songs });
      localStorage.removeItem(storageKey);
      location.assign("/paklik?id=" + target);
    } catch (e) { setFileError(messageOf(e)); setSaving(false); }
  }

  function preview(rows: ImportRow[]) {
    if (!rows.length) {
      setFileError(tx("Adj meg legalább egy dalt."));
      return;
    }
    setFileError("");
    if (draft.rows.length) {
      setPending(rows);
      return;
    }
    update({ ...draft, rows, selected: {} });
  }

  /** Pasted text may hold Spotify links (playlist, album, track): those are read through Spotify, the other lines as typed. */
  async function previewPasted() {
    const { refs, rest } = splitSpotifyLines(draft.paste);
    const typed = parsePastedSongs(rest);
    if (!refs.length) { preview(typed); return; }
    setReading(true);
    setFileError("");
    try {
      const { rows } = await playerApi<{ rows: ImportRow[] }>("player/spotify", { action: "import",
        links: refs.map(ref => `https://open.spotify.com/${ref.kind}/${ref.id}`) });
      preview([...rows, ...typed].slice(0, playlistMax));
    } catch (e) {
      setFileError(messageOf(e));
    } finally {
      setReading(false);
    }
  }

  function exportCsv() {
    downloadCsv(draft.name, songsToCsv(matches.flatMap(({ song, issue }) => song && issue !== "duplicate" ? [song] : [])));
  }

  /** Saves the matched songs as a private playlist in the player's Spotify account. */
  async function exportToSpotify() {
    const ids = matches.flatMap(({ song, issue }) => song && issue !== "duplicate" ? [spotifyTrackId(song.spotifyId) ?? []].flat() : []);
    if (!ids.length) { setFileError(tx("Egyik dalhoz sincs Spotify-azonosító, ezért nincs mit exportálni.")); return; }
    setReading(true);
    setFileError("");
    setExported("");
    try {
      const { url, count } = await playerApi<{ url: string; count: number }>("player/spotify", { action: "export", name: draft.name.trim() || "Music Game", ids });
      setExported(tx("Kész: {0} dal került a Spotify-lejátszólistába.", { "0": count }) + " " + url);
    } catch (e) {
      setFileError(messageOf(e));
    } finally {
      setReading(false);
    }
  }

  function selectSong(song: Song) {
    if (replacement !== null) {
      update({ ...draft, selected: { ...draft.selected, [replacement]: song.id } });
      setReplacement(null);
    } else if (draft.rows.length < playlistMax && !currentIds.has(song.id)) {
      update({
        ...draft,
        rows: [...draft.rows, { artist: song.artist, title: song.title, year: String(song.year) }],
        selected: { ...draft.selected, [draft.rows.length]: song.id },
      });
    }
  }

  function offerUndo(text: string, restore: (now: Draft) => Draft) {
    toast(text, { label: tx("Visszavonás"), run: () => { setReplacement(null); update(restore(latest.current)); } });
  }

  function removeRow(index: number) {
    const row = draft.rows[index];
    const chosen = draft.selected[index];
    const rows = draft.rows.filter((_, position) => position !== index);
    const selected = Object.fromEntries(rows.flatMap((_, position) => {
      const id = draft.selected[position < index ? position : position + 1];
      return id === undefined ? [] : [[position, id]];
    }));
    setReplacement(null);
    update({ ...draft, rows, selected });
    offerUndo(tx("{0} törölve.", { "0": row.title || row.artist }), now => {
      // The row goes back to its place; the chosen recordings below it move down with their rows.
      const at = Math.min(index, now.rows.length);
      const restored = Object.fromEntries(Object.entries(now.selected).map(([key, id]) => [Number(key) < at ? Number(key) : Number(key) + 1, id]));
      return { ...now, rows: [...now.rows.slice(0, at), row, ...now.rows.slice(at)], selected: chosen === undefined ? restored : { ...restored, [at]: chosen } };
    });
  }

  return (
    <div className="grid items-start gap-(--page-gap) 2xl:grid-cols-2">
      <Card className="gap-4 p-5">
        <h2 className="text-xl font-black">{saved ? tx("Lista szerkesztése") : signedIn ? tx("Lista mentése a profilodba") : tx("Vendégpiszkozat")}</h2>
        {!signedIn && <p className="text-sm">{tx("A piszkozat ebben a böngészőben marad. Regisztráció után innen mentheted a listáid közé.")}</p>}
        <label className="grid gap-1 text-sm font-bold">{tx("Lista neve")}
          <Input maxLength={100} value={draft.name} aria-invalid={attempted && !!nameError} onChange={(event) => update({ ...draft, name: event.target.value })} />
          <FieldError message={attempted && nameError ? tx(nameError.message) : null} />
        </label>
        <label className="grid gap-1 text-sm font-bold">{tx("Rövid leírás")}
          <Input maxLength={250} value={draft.description} onChange={(event) => update({ ...draft, description: event.target.value })} />
          <FieldError message={descriptionError ? tx(descriptionError.message) : null} />
        </label>
        <Field label={tx("Lemezcímke")}>
          <Select value={draft.label ?? "primary"} onValueChange={next => update({ ...draft, label: next as Draft["label"] })}
            options={[
              { value: "primary", label: tx("Rózsaszín"), color: "var(--primary)" },
              { value: "secondary", label: tx("Lila"), color: "var(--secondary)" },
              { value: "accent", label: tx("Cián"), color: "var(--accent)" },
            ]} />
        </Field>
        {importEnabled && <><Field label={tx("Beillesztett dallista")}>
          <Textarea maxLength={400000}
            placeholder={tx("Előadó – Cím – Év")}
            value={draft.paste} onChange={(event) => update({ ...draft, paste: event.target.value })} />
        </Field>
        <p className="t-caption">{tx("Soronként egy dal, vagy Spotify-link: lejátszólista, album vagy dal. A CSV első sorában artist, title, year (és opcionálisan spotify) oszlop legyen.")}</p>
        <div className="flex flex-wrap items-end gap-3">
          <Button disabled={reading} onClick={() => void previewPasted()}>{tx("Lista ellenőrzése")}</Button>
          <label className="grid min-w-0 gap-1 text-sm font-bold">{tx("CSV vagy XLSX")}
            <Input type="file" accept=".csv,.xlsx" disabled={reading} onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              setReading(true);
              try {
                preview(await readSongImport(file));
              } catch (error) {
                setFileError(error instanceof Error ? tx(error.message) : tx("Az import sikertelen."));
              } finally {
                setReading(false);
              }
            }} />
          </label>
        </div>
        </>}
        {matches.length > 0 && <Button variant="outline" className="w-fit" onClick={exportCsv}>
          <Download aria-hidden />{tx("Lista exportálása (CSV)")}</Button>}
        {matches.length > 0 && <Button variant="outline" className="w-fit" disabled={reading} onClick={() => void exportToSpotify()}>
          <Music aria-hidden />{tx("Mentés Spotify-lejátszólistába")}</Button>}
        {exported && <p role="status" className="text-sm font-bold wrap-anywhere">{exported}</p>}
        {fileError && <p role="alert" className="text-sm">{fileError}</p>}
        {saveError && <p role="alert" className="text-sm">{tx("A böngészőben nem sikerült menteni a piszkozatot.")}</p>}
        {pending && (
          <div className="grid gap-3 rounded-lg border-2 border-border bg-muted p-3" role="status">
            <p className="text-sm font-bold">{tx("Újraimportálás · {0} új egyezés · {1} jelenlegi egyezés kerül ki · {2} egyeztetendő sor", { "0": [...pendingIds].filter((id) => !currentIds.has(id)).length, "1": [...currentIds].filter((id) => !pendingIds.has(id)).length, "2": pendingMatches.filter(({ song }) => !song).length })}</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => {
                const { rows, selected } = draft;
                update({ ...draft, rows: pending, selected: {} });
                setReplacement(null);
                setPending(null);
                offerUndo(tx("A lista lecserélve."), now => ({ ...now, rows, selected }));
              }}>{tx("Lista cseréje")}</Button>
              <Button variant="secondary" onClick={() => {
                update({ ...draft, rows: [...draft.rows, ...pending].slice(0, playlistMax) });
                setReplacement(null);
                setPending(null);
              }}>{tx("Hozzáadás a listához")}</Button>
              <Button variant="outline" onClick={() => setPending(null)}>{tx("Mégse")}</Button>
            </div>
          </div>
        )}
        {attempted && problems.length > 0 && <ul role="alert" className="grid gap-1 text-sm font-bold text-destructive">
          {problems.map(problem => <li key={problem}>{problem}</li>)}</ul>}
        {profiles && <Button disabled={saving} onClick={saveDeck}>
          {saved ? tx("Új verzió mentése") : tx("Mentés a listáim közé")}</Button>}
        {canAppend && ownDecks.length > 0 && matches.length > 0 && <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1 basis-48"><Field label={tx("Vagy add egy meglévő listádhoz")}>
            <Select value={target} onValueChange={setTarget} options={[
              { value: "", label: tx("Válassz listát") },
              ...ownDecks.map(deck => ({ value: deck.id, label: deck.shelf === "own" ? deck.name : `${deck.name} · ${deck.creator}` })),
            ]} />
          </Field></div>
          <Button variant="outline" disabled={saving || !target || !playable} onClick={() => void appendToDeck()}>
            <ListPlus aria-hidden />{tx("Dalok hozzáadása")}</Button>
        </div>}
      </Card>
      <Card className="gap-4 p-5">
        <h2 className="text-xl font-black">{tx("Katalógus és importelőnézet")}</h2>
        {!ready && <p role="status" className="text-sm">{tx("Daltár betöltése…")}</p>}
        {catalogError && <div role="alert" className="flex flex-wrap gap-2 text-sm">
          {tx("A teljes katalógus nem érhető el. A mintalista kereshető.")}
          <Button variant="outline" onClick={() => {
            setReady(false);
            setCatalogError(false);
            setRetry(retry + 1);
          }}>{tx("Újrapróbálás")}</Button>
        </div>}
        <label className="grid gap-1 text-sm font-bold">{replacement === null ? tx("Keresés előadó vagy cím alapján") : tx("{0}. sor · válassz felvételt", { "0": replacement + 1 })}
          <Input value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        {replacement !== null && <Button variant="outline" className="w-fit" onClick={() => setReplacement(null)}>{tx("Egyeztetés megszakítása")}</Button>}
        <Button variant="outline" className="w-fit" aria-expanded={browsing} onClick={() => setBrowsing(!browsing)}>
          <ListPlus aria-hidden />{browsing ? tx("Daltár bezárása") : tx("Válogatás a daltárból")}</Button>
        {results.length > 0 && <VirtualList count={results.length} label={tx("Válogatás a daltárból")} rowClassName="h-14 pb-2">
          {position => {
            const song = results[position];
            const name = `${song.artist} – ${song.title} (${song.year})`;
            const row = replacement === null ? matches.findIndex(match => match.song?.id === song.id && match.issue !== "duplicate") : -1;
            return <div className={cn("flex h-full items-center gap-2 rounded-lg border-2 border-border px-3 text-sm", row >= 0 && "border-primary bg-primary/10")}>
              <span className="min-w-0 flex-1 truncate" title={name}>{name}</span>
              {replacement !== null
                ? <Button variant="outline" onClick={() => selectSong(song)}>{tx("Kiválasztás")}</Button>
                : row >= 0 ? <IconButton label={tx("Kivétel a listából")} onClick={() => removeRow(row)}><Check aria-hidden /></IconButton>
                : <IconButton label={tx("Hozzáadás")} disabled={draft.rows.length >= playlistMax} onClick={() => selectSong(song)}><Plus aria-hidden /></IconButton>}
            </div>;
          }}
        </VirtualList>}
        {search.length >= 2 && !results.length && <p className="text-sm">{tx("Nincs találat a daltárban.")}</p>}
        {matches.length > 0 && (
          <>
            <p aria-live="polite" className="text-sm font-bold">{tx("{0} sorból {1} játszható, {2} egyeztetendő, {3} ismétlés.", { "0": matches.length, "1": playable, "2": matches.length - playable - duplicates, "3": duplicates })}</p>
            {matches.length !== playable && <CheckboxField checked={onlyProblems}
              onCheckedChange={checked => setOnlyProblems(checked === true)}>
              {tx("Csak a javítandó sorok")}
            </CheckboxField>}
            <VirtualList count={rows.length} label={tx("Katalógus és importelőnézet")} rowClassName="h-34 pb-2 @xl:h-20">
              {position => {
                const { row, song, issue, candidates, index } = rows[position];
                const name = `${row.artist || tx("Ismeretlen előadó")} – ${row.title || tx("Hiányzó cím")}${row.year ? ` (${row.year})` : ""}`;
                const found = `${issue ? tx(statuses[issue]) : tx("Biztos találat")}${song ? ` · ${song.artist} – ${song.title} (${song.year})` : ""}`;
                return (
                  <div className={cn("flex h-full flex-col justify-center gap-1.5 rounded-lg border-2 border-border px-3 text-sm @xl:flex-row @xl:items-center @xl:gap-3", issue && "border-destructive/60")}>
                    <div className="min-w-0 @xl:w-2/5">
                      <p className="truncate font-bold" title={name}>{name}</p>
                      <p className="truncate t-caption" title={found}>{found}</p>
                    </div>
                    <div className="flex min-w-0 items-center gap-1 @xl:flex-1">
                      <div className="min-w-0 flex-1">
                        {song && !issue && <Input aria-label={tx("Személyes emlék a felfedéshez")} placeholder={tx("Személyes emlék a felfedéshez")}
                          maxLength={500} value={draft.memories?.[song.id] ?? ""} onChange={e => update({
                            ...draft, memories: { ...draft.memories, [song.id]: e.target.value },
                          })} />}
                        {issue === "unmatched" && row.spotifyId && signedIn && <PublishSong key={row.spotifyId} row={row} onAdded={added => {
                          setCatalog(current => current.some(item => item.id === added.id) ? current : [...current, added]);
                          update({ ...draft, selected: { ...draft.selected, [index]: added.id } });
                        }} />}
                        {candidates.length > 0 && issue && issue !== "duplicate" && (
                          <Select aria-label={tx("Katalógusváltozat")} value={draft.selected[index] ?? ""}
                            onValueChange={next => update({ ...draft, selected: { ...draft.selected, [index]: next } })}
                            options={[
                              { value: "", label: tx("Automatikus egyeztetés") },
                              ...candidates.map(candidate => ({
                                value: candidate.id,
                                label: `${candidate.title} · ${candidate.year}`,
                                hint: candidate.album || undefined,
                              })),
                            ]} />
                        )}
                      </div>
                      <IconButton label={tx("Másik felvétel")} onClick={() => { setReplacement(index); setQuery(row.artist); }}><Replace aria-hidden /></IconButton>
                      <IconButton label={tx("Sor eltávolítása")} onClick={() => removeRow(index)}><Trash2 aria-hidden /></IconButton>
                    </div>
                  </div>
                );
              }}
            </VirtualList>
          </>
        )}
      </Card>
    </div>
  );
}

export default function DeckDraft(props: EditorProps) {
  const tx = useT();
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  return hydrated ? <DraftEditor {...props} /> : <p role="status">{tx("Piszkozat betöltése…")}</p>;
}
