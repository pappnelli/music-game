"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import DeckShelfOptions from "@/components/DeckShelfOptions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { loadCatalog } from "@/lib/songLoader";
import { startSolo, type SoloGame } from "@/lib/soloGame";
import { shuffleSongs, type Song } from "@/lib/store/gameSlice";
import { builtInDeck, warmupDeck } from "@/lib/warmupDeck";
import TimelineGame from "./TimelineGame";
import ResultSaveNotice from "@/components/ResultSaveNotice";
import { newId } from "@/lib/newId";
import { recordResult } from "@/lib/resultRecorder";
import { useShellFocus } from "@/components/shell/AppShell";
import { messageOf, playerApi, playerHome, privateKey, resumeProgress, saveProgress } from "@/lib/playerClient";
import type { DeckView, ShelfDeck } from "@/lib/playerTypes";
import { useT } from "@/lib/i18n/client";

const storageKey = "music-game:solo:v1";
const subscribe = () => () => {};

function readGame(): SoloGame | null {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null") as SoloGame | null;
    return saved && Array.isArray(saved.timeline) && Array.isArray(saved.remaining) && Array.isArray(saved.guesses)
      ? saved
      : null;
  } catch {
    return null;
  }
}

function SoloSession({ catalogEnabled }: { catalogEnabled: boolean }) {
  const tx = useT();
  const [game, setGame] = useState(readGame);
  const [storageError, setStorageError] = useState(false);
  const [catalog, setCatalog] = useState<Song[] | null>(null);
  const [deck, setDeck] = useState("warmup");
  const [genre, setGenre] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [shelf, setShelf] = useState<ShelfDeck[]>([]);
  const [privateDeck, setPrivateDeck] = useState<DeckView>();
  const [notice, setNotice] = useState("");
  const [restoring, setRestoring] = useState(true);
  // An active round is a game screen: no tab bar or menu while it runs.
  useShellFocus(!!game);
  useEffect(() => {
    let active = true;
    const requested = new URLSearchParams(location.search).get("pakli");
    const run = sessionStorage.getItem(privateKey("solo"));
    if (requested) { setDeck(requested); setGame(null); }
    playerHome().then(h => { if (active) setShelf(h.decks); }).catch(() => {});
    if (!requested && run) {
      resumeProgress<SoloGame>(run).then(s => { if (active) setGame(s); })
        .catch(e => { if (active) setNotice(messageOf(e)); })
        .finally(() => { if (active) setRestoring(false); });
    } else setRestoring(false);
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (["warmup", "catalog"].includes(deck)) return;
    let active = true;
    playerApi<DeckView>("decks", { action: "view", id: deck }).then(d => { if (active) setPrivateDeck(d); })
      .catch(e => { if (active) setNotice(messageOf(e)); });
    return () => { active = false; };
  }, [deck]);

  function update(next: SoloGame | null) {
    // Only the moment of finishing is recorded; reopening a saved result never counts again.
    if (next?.finished && game && !game.finished && next.guesses.length) {
      void recordResult({
        kind: "solo", id: next.launch?.id ?? next.resultId ?? newId(),
        deck: next.launch?.deck ?? builtInDeck(next.deckIds),
        rounds: next.guesses.map(({ song, correct }) => ({ year: song.year, correct })),
      });
    }
    setGame(next);
    try {
      if (next?.launch) {
        sessionStorage.setItem(privateKey("solo"), next.launch.id);
        void saveProgress(next).catch(() => setStorageError(true));
        return;
      }
      sessionStorage.removeItem(privateKey("solo"));
      if (next) localStorage.setItem(storageKey, JSON.stringify(next));
      else localStorage.removeItem(storageKey);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }

  async function fetchCatalog() {
    setLoading(true);
    setLoadError(false);
    try {
      const rows = await loadCatalog();
      setCatalog(rows.filter((song) => song.audioSrc || song.spotifyId?.match(/^(?:https:\/\/open\.spotify\.com\/track\/)?[a-zA-Z0-9]{22}(?:\?.*)?$/)));
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  const available = deck === "warmup" ? warmupDeck : deck === "catalog" ? catalog ?? []
    : privateDeck?.id === deck ? privateDeck.songs.filter(s => s.audioSrc || catalogEnabled) : [];
  const genres = [...new Set(available.flatMap((song) => song.genres))].sort();
  const songs = available.filter((song) =>
    (!genre || song.genres.includes(genre)) && (!from || song.year >= Number(from)) && (!to || song.year <= Number(to)),
  );
  const field = "min-h-11 w-full rounded-lg border-2 border-border bg-background px-3";

  return (
    <>
      {storageError && <p role="alert" className="text-sm font-bold">{tx("A böngészőben nem sikerült menteni a játékot.")}</p>}
      {notice && <p role="status">{notice}</p>}
      <ResultSaveNotice />
      {restoring ? <p>{tx("Mentés betöltése…")}</p> : game ? <TimelineGame game={game} update={update} reset={() => update(null)} /> : (
        <Card className="gap-4 p-5">
          <h2 className="text-xl font-black">{tx("Válassz listát")}</h2>
          <label className="grid gap-1 text-sm font-bold">
            {tx("Lejátszási lista")}
            <select className={field} value={deck} onChange={(event) => {
              const selected = event.target.value;
              setDeck(selected);
              setGenre("");
              setFrom("");
              setTo("");
              if (selected === "catalog" && !catalog && !loading) void fetchCatalog();
            }}>
              <optgroup label={tx("Kiemeltek")}>
                <option value="warmup">{tx("Klasszikus mintalista")}</option>
                {catalogEnabled && <option value="catalog">{tx("Teljes katalógus")}</option>}
              </optgroup>
              <DeckShelfOptions decks={shelf} />
            </select>
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("Műfaj")}
            <select className={field} value={genre} onChange={(event) => setGenre(event.target.value)}>
              <option value="">{tx("Minden műfaj")}</option>
              {genres.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-sm font-bold">
              {tx("Ettől az évtől")}
              <input className={field} type="number" value={from} onChange={(event) => setFrom(event.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-bold">
              {tx("Eddig az évig")}
              <input className={field} type="number" value={to} onChange={(event) => setTo(event.target.value)} />
            </label>
          </div>
          {deck === "catalog" && loading && <p role="status">{tx("Daltár betöltése…")}</p>}
          {deck === "catalog" && loadError && (
            <div role="alert" className="flex flex-wrap items-center gap-3">
              <p>{tx("Nem sikerült betölteni a daltárat.")}</p>
              <Button variant="outline" onClick={fetchCatalog}>{tx("Újrapróbálás")}</Button>
            </div>
          )}
          <p className="text-sm" aria-live="polite">{tx("{0} játszható dal.", { "0": songs.length })}{" "}{songs.length === 0 && tx("Bővítsd az évkört vagy válassz másik műfajt.")}</p>
          <Button disabled={songs.length === 0 || loading} onClick={async () => {
            if (privateDeck?.id === deck) {
              setLoading(true);
              try {
                const next = await playerApi<SoloGame>("decks", { action: "start", id: deck, version: privateDeck.version, mode: "solo",
                  rules: { deck, teams: [], genre: genre ? [genre] : [], yearStart: Number(from || 0), yearEnd: Number(to || 9999),
                    songsPerYear: null, startingTokens: 0, winCondition: 2, musicMode: "qr", finalRoundRule: "instant" } });
                update(next);
                history.replaceState(null, "", "/solo");
              } catch (e) { setNotice(messageOf(e)); } finally { setLoading(false); }
              return;
            }
            setLoading(true);
            try {
              const fresh = deck === "catalog" ? (await loadCatalog()).filter(song =>
                (song.audioSrc || song.spotifyId?.match(/^(?:https:\/\/open\.spotify\.com\/track\/)?[a-zA-Z0-9]{22}(?:\?.*)?$/))
                  && (!genre || song.genres.includes(genre)) && (!from || song.year >= Number(from)) && (!to || song.year <= Number(to)),
              ) : songs;
              if (!fresh.length) throw new Error(tx("A daltár változott. Bővítsd a szűrőket."));
              const years = fresh.map(({ year }) => year);
              const anchor = Math.round((Math.min(...years) + Math.max(...years)) / 2);
              update(startSolo(shuffleSongs(fresh), [anchor]));
            } catch (err) { setNotice(messageOf(err)); }
            finally { setLoading(false); }
          }}>{tx("Szóló indítása")}</Button>
        </Card>
      )}
    </>
  );
}

export default function SoloClient({ catalogEnabled }: { catalogEnabled: boolean }) {
  const tx = useT();
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  return hydrated ? <SoloSession catalogEnabled={catalogEnabled} /> : <p role="status">{tx("Szóló betöltése…")}</p>;
}
