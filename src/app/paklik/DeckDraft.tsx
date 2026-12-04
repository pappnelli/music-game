"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import VirtualList from "@/components/VirtualList";
import { Replace, Trash2 } from "lucide-react";
import { Select } from "@/components/ui/select";
import { CheckboxField } from "@/components/ui/checkbox";
import { Input, Textarea } from "@/components/ui/input";
import { parsePastedSongs, readSongImport, reviewImport, type ImportMatch, type ImportRow } from "@/lib/deckImport";
import { loadSongs } from "@/lib/songLoader";
import { playerApi, messageOf } from "@/lib/playerClient";
import { deckSchema, playlistMax, type DeckView, type DeckContent } from "@/lib/playerTypes";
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
  const [saving, setSaving] = useState(false);
  const [catalog, setCatalog] = useState<Song[]>(warmupDeck);
  const [catalogError, setCatalogError] = useState(false);
  const [ready, setReady] = useState(false);
  const [retry, setRetry] = useState(0);
  const [fileError, setFileError] = useState("");
  const [reading, setReading] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState<number | null>(null);
  const [pending, setPending] = useState<ImportRow[] | null>(null);
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [attempted, setAttempted] = useState(false);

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

  const results = search.length >= 2
    ? catalog.filter((song) => `${song.artist} ${song.title}`.toLowerCase().includes(search)).slice(0, 12)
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
      const result = await playerApi<{ id: string }>("decks", { action: saved ? "save" : "create", id: saved?.id, version: saved?.version, content });
      if (!saved) localStorage.removeItem(storageKey);
      location.assign("/paklik?id=" + result.id);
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

  function removeRow(index: number) {
    const rows = draft.rows.filter((_, position) => position !== index);
    const selected = Object.fromEntries(rows.flatMap((_, position) => {
      const id = draft.selected[position < index ? position : position + 1];
      return id === undefined ? [] : [[position, id]];
    }));
    setReplacement(null);
    update({ ...draft, rows, selected });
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
        <div className="flex flex-wrap items-end gap-3">
          <Button disabled={reading} onClick={() => preview(parsePastedSongs(draft.paste))}>{tx("Lista ellenőrzése")}</Button>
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
        {fileError && <p role="alert" className="text-sm">{fileError}</p>}
        {saveError && <p role="alert" className="text-sm">{tx("A böngészőben nem sikerült menteni a piszkozatot.")}</p>}
        {pending && (
          <div className="grid gap-3 rounded-lg border-2 border-border bg-muted p-3" role="status">
            <p className="text-sm font-bold">{tx("Újraimportálás · {0} új egyezés · {1} jelenlegi egyezés kerül ki · {2} egyeztetendő sor", { "0": [...pendingIds].filter((id) => !currentIds.has(id)).length, "1": [...currentIds].filter((id) => !pendingIds.has(id)).length, "2": pendingMatches.filter(({ song }) => !song).length })}</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => {
                update({ ...draft, rows: pending, selected: {} });
                setReplacement(null);
                setPending(null);
              }}>{tx("Lista cseréje")}</Button>
              <Button variant="outline" onClick={() => setPending(null)}>{tx("Mégse")}</Button>
            </div>
          </div>
        )}
        {attempted && problems.length > 0 && <ul role="alert" className="grid gap-1 text-sm font-bold text-destructive">
          {problems.map(problem => <li key={problem}>{problem}</li>)}</ul>}
        {profiles && <Button disabled={saving} onClick={saveDeck}>
          {saved ? tx("Új verzió mentése") : tx("Mentés a listáim közé")}</Button>}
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
        {results.length > 0 && <ul className="grid gap-2">
          {results.map((song) => (
            <li key={song.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>{song.artist} – {song.title} ({song.year})</span>
              <Button variant="outline" disabled={replacement === null && (draft.rows.length >= playlistMax || currentIds.has(song.id))}
                onClick={() => selectSong(song)}>{replacement === null ? tx("Hozzáadás") : tx("Kiválasztás")}</Button>
            </li>
          ))}
        </ul>}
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
