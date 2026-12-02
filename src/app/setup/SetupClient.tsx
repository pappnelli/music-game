"use client";

import AppBackground from "@/components/AppBackground";
import DeckShelfOptions from "@/components/DeckShelfOptions";
import Disc from "@/components/Disc";
import ThemeToggle from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { loadCatalog } from "@/lib/songLoader";
import { playerApi, playerHome, messageOf, privateKey } from "@/lib/playerClient";
import type { PlayerHome, DeckView } from "@/lib/playerTypes";
import { lastRoomKey, roomApi } from "@/lib/roomClient";
import { loadSavedGame, type GameState } from "@/lib/store/gameSlice";
import { capSongsPerYear, clearAbortedStatus, type Song, type Team as GameTeam, shuffleSongs, songMatchesFilters, startGame } from "@/lib/store/gameSlice";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  addTeam,
  applyPreset,
  initFiltersFromCatalog,
  removeTeam,
  reorderTeams,
  setDeck,
  setFinalRoundRule,
  setGenre,
  setMusicMode,
  setSongsPerYear,
  setStartingTokens,
  setWinCondition,
  setYearEnd,
  setYearStart,
  Team,
} from "@/lib/store/setupSlice";
import { getUniqueTeamColor } from "@/lib/teamColors";
import { useAppNavigate } from "@/lib/useAppNavigate";
import { useEdgeFadeStyle } from "@/lib/useEdgeFade";
import { Disc3, ListMusic, Sliders, Users } from "lucide-react";
import { signIn, useSession } from "next-auth/react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { warmupDeck } from "@/lib/warmupDeck";
import BackButton from "./components/BackButton";
import FinalRoundRuleSelector from "./components/FinalRoundRuleSelector";
import GenreSelector from "./components/GenreSelector";
import MusicModeSelector from "./components/MusicModeSelector";
import NewTeamInput from "./components/NewTeamInput";
import SongsPerYearSelector from "./components/SongsPerYearSelector";
import StartGameButton from "./components/StartGameButton";
import StartTokenSelector from "./components/StartTokenSelector";
import TeamList from "./components/TeamList";
import WinnerCardsSelector from "./components/WinnerCardsSelector";
import YearRangeSelector from "./components/YearRangeSelector";
import { useT } from "@/lib/i18n/client";

function subscribeLastRoom(change: () => void) {
  window.addEventListener("storage", change);
  return () => window.removeEventListener("storage", change);
}

export default function SetupClient({ roomMode = false }: { roomMode?: boolean }) {
  const tx = useT();
  const navigate = useAppNavigate();
  const dispatch = useAppDispatch();
  const [catalogResult, setCatalogResult] = useState<{ deck: string; songs: Song[]; version?: number }>();
  const [home, setHome] = useState<PlayerHome>();
  const [notice, setNotice] = useState("");
  const [presetName, setPresetName] = useState("");
  const [activePreset, setActivePreset] = useState("");
  const [starting, setStarting] = useState(false);
  const lastRoom = useSyncExternalStore(subscribeLastRoom,
    () => roomMode ? localStorage.getItem(lastRoomKey) : null, () => null);
  const [retry, setRetry] = useState(0);
  const [loadError, setLoadError] = useState(false);

  const { status } = useSession();
  const isSpotifyLoggedIn = status === "authenticated";

  const setup = useAppSelector(s => s.setup);
  const { deck = "catalog", genre, genres, yearStart, yearEnd, songsPerYear, startingTokens, winCondition, teams, musicMode, finalRoundRule } = setup;
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("pakli");
    if (id) dispatch(setDeck(id));
    playerHome().then(setHome).catch(() => {});
  }, [dispatch]);

  const gameStatus = useAppSelector((s) => s.game.status);
  const catalog = catalogResult?.deck === deck ? catalogResult.songs : undefined;
  const filteredSongs = useMemo(
    () => (catalog ?? []).filter((song) => songMatchesFilters(song, { selectedGenres: genre, yearStart, yearEnd })),
    [catalog, genre, yearStart, yearEnd],
  );
  const songCount = capSongsPerYear(filteredSongs, songsPerYear).length;

  const trimmedTeamNames = teams.map((t) => t.name.trim().toLowerCase());
  const hasDuplicateTeamNames = new Set(trimmedTeamNames).size !== trimmedTeamNames.length;

  const missingRequirements = [
    !roomMode && teams.length < 2 && tx("Adj hozzá legalább két csapatot"),
    !roomMode && hasDuplicateTeamNames && tx("A csapatnevek legyenek különbözők"),
    genre.length === 0 && tx("Válassz legalább egy műfajt"),
    (!yearStart || !yearEnd) && tx("Adj meg érvényes évkört"),
    !!yearStart && !!yearEnd && yearStart > yearEnd && tx("A kezdő év nem lehet későbbi a záró évnél"),
    !catalog && tx("Várd meg, amíg betölt a lista"),
    songCount < (roomMode ? 4 : teams.length * 2) && tx("Kevés a dal. Bővítsd az évkört, válassz több műfajt vagy nagyobb listát."),
    !winCondition && tx("Add meg a győzelemhez szükséges kártyaszámot"),
    !roomMode && musicMode === "spotify" && !isSpotifyLoggedIn && tx("A folytatáshoz kapcsold össze a Spotify-fiókodat"),
  ].filter(Boolean) as string[];

  const isStartDisabled = missingRequirements.length > 0;

  useEffect(() => {
    let cancelled = false;
    async function loadDeck() {
      try {
        const privateDeck = !["warmup", "catalog"].includes(deck)
          ? await playerApi<DeckView>("decks", { action: "view", id: deck }) : undefined;
        const songs = privateDeck?.songs ?? (deck === "warmup" ? warmupDeck : await loadCatalog());
        if (cancelled) return;
        dispatch(initFiltersFromCatalog(songs));
        setCatalogResult({ deck, songs, version: privateDeck?.version });
      } catch {
        if (!cancelled) setLoadError(true);
      }
    }
    void loadDeck();
    return () => { cancelled = true; };
  }, [deck, dispatch, retry]);

  useEffect(() => {
    if (!roomMode && gameStatus === "aborted") {
      dispatch(clearAbortedStatus());
    }
  }, [gameStatus, dispatch, roomMode]);

  function handleBack() {
    navigate("/");
  }

  async function handleStart() {
    if (isStartDisabled || !catalog) return;
    if (roomMode) {
      setStarting(true);
      try {
        const room = await roomApi<{ id: string }>("", { rules: { ...setup, deck, musicMode: "qr" }, version: catalogResult?.version });
        localStorage.setItem(lastRoomKey, room.id);
        navigate("/buliszoba/" + room.id);
      } catch (e) { setNotice(messageOf(e)); }
      finally { setStarting(false); }
      return;
    }
    if (catalogResult?.version) {
      setStarting(true);
      try {
        const game = await playerApi<GameState>("decks", { action: "start", id: deck, version: catalogResult.version, mode: "party", rules: setup });
        sessionStorage.setItem(privateKey("party"), game.launch!.id);
        dispatch(loadSavedGame(game));
        navigate("/game", tx("Indul a játék…"));
      } catch (e) { setNotice(messageOf(e)); }
      finally { setStarting(false); }
      return;
    }
    setStarting(true);
    try {
      const freshCatalog = deck === "catalog" ? await loadCatalog() : catalog;
      const freshSongs = capSongsPerYear(shuffleSongs(freshCatalog.filter(song =>
        songMatchesFilters(song, { selectedGenres: genre, yearStart, yearEnd }))), songsPerYear);
      if (freshSongs.length < teams.length * 2) throw new Error(tx("A daltár változott. Bővítsd a szűrőket, vagy válassz másik listát."));
      sessionStorage.removeItem(privateKey("party"));
      const initializedTeams: GameTeam[] = teams.map((team) => ({
        id: team.id,
        name: team.name,
        color: team.color,
        cards: [],
        tokens: startingTokens,
        timeline: [],
      }));

      dispatch(
        startGame({
          selectedGenres: genre,
          genres,
          yearStart,
          yearEnd,
          songsPerYear,
          songs: freshSongs,
          catalog: freshCatalog,
          teams: initializedTeams,
          startingTokens: startingTokens,
          winCondition: winCondition,
          musicMode: musicMode,
          finalRoundRule,
        }),
      );

      navigate("/game", tx("Indul a játék…"));
    } catch (e) { setNotice(messageOf(e)); }
    finally { setStarting(false); }
  }

  function handleRemoveTeam(id: string) {
    dispatch(removeTeam(id));
  }

  function handleReorderTeams(newTeams: Team[]) {
    dispatch(reorderTeams(newTeams));
  }

  const mainRef = useRef<HTMLElement>(null);
  const mainFadeStyle = useEdgeFadeStyle(mainRef, "y");
  const musicCardRef = useRef<HTMLDivElement>(null);
  const musicCardFadeStyle = useEdgeFadeStyle(musicCardRef, "y");
  const rulesCardRef = useRef<HTMLDivElement>(null);
  const rulesCardFadeStyle = useEdgeFadeStyle(rulesCardRef, "y");
  const teamListRef = useRef<HTMLDivElement>(null);
  const teamListFadeStyle = useEdgeFadeStyle(teamListRef, "y");

  return (
    <div className="relative flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      <AppBackground />

      <header className="flex items-center justify-between gap-3 border-b-2 border-border pt-[calc(0.75rem+env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-3 pl-[max(1rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))]">
        <div className="flex items-center gap-2">
          <Disc size={22} spin shadow="0 1px 0 0 color-mix(in oklch, var(--primary), black 30%)" />
          <h1 className="text-lg font-black tracking-tight text-foreground sm:text-xl">{roomMode ? tx("Buliszoba") : tx("Játékbeállítások")}</h1>
        </div>
        <ThemeToggle />
      </header>

      <main
        ref={mainRef}
        style={mainFadeStyle}
        className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 lg:overflow-hidden place-content-center"
      >
        <div className="mx-auto flex h-fit max-h-full max-w-[1600px] flex-col items-stretch gap-5 lg:flex-row lg:justify-center">
          <Card
            ref={musicCardRef}
            style={musicCardFadeStyle}
            className="gap-4 p-4 sm:p-5 lg:w-80 lg:shrink-0 lg:overflow-y-auto xl:w-96 [animation:pop-in_0.4s_cubic-bezier(0.34,1.56,0.64,1)_backwards]"
          >
            <h2 className="flex items-center gap-2 text-sm font-black tracking-wide text-foreground uppercase">
              <ListMusic className="size-4 text-primary" />
              {tx("Zene")}
            </h2>

            <label className="grid gap-1 text-sm font-bold">
              {tx("Lejátszási lista")}
              <select className="min-h-11 rounded-lg border-2 border-border bg-background px-3" value={deck} onChange={(event) => {
                setLoadError(false);
                setCatalogResult(undefined);
                dispatch(setDeck(event.target.value));
              }}>
                <optgroup label={tx("Kiemeltek")}>
                  <option value="catalog">{tx("Teljes katalógus")}</option>
                  <option value="warmup">{tx("Klasszikus mintalista")}</option>
                </optgroup>
                <DeckShelfOptions decks={home?.decks ?? []} />
              </select>
            </label>
            {!catalog && (loadError ? (
              <div role="alert" className="space-y-2 text-sm">
                <p>{tx("Nem sikerült betölteni a daltárat.")}</p>
                <Button variant="outline" onClick={() => { setLoadError(false); setRetry(retry + 1); }}>{tx("Újrapróbálás")}</Button>
              </div>
            ) : <p role="status" className="flex items-center gap-2 text-sm"><Disc3 className="size-4" />{" "}{tx("Lista betöltése…")}</p>)}

            <GenreSelector genres={genres} selected={genre} onChange={(list) => dispatch(setGenre(list))} />

            <YearRangeSelector
              yearStart={yearStart}
              yearEnd={yearEnd}
              onStartChange={(v) => dispatch(setYearStart(v))}
              onEndChange={(v) => dispatch(setYearEnd(v))}
            />

            <SongsPerYearSelector value={songsPerYear} onChange={(v) => dispatch(setSongsPerYear(v))} />

            <p className="text-xs font-semibold text-muted-foreground">{tx("{0} dal felel meg a szűrőknek.", { "0": songCount })}</p>
          </Card>

          <Card
            ref={rulesCardRef}
            style={rulesCardFadeStyle}
            className="gap-4 p-4 sm:p-5 lg:w-80 lg:shrink-0 lg:overflow-y-auto xl:w-96 [animation:pop-in_0.4s_cubic-bezier(0.34,1.56,0.64,1)_backwards] [animation-delay:100ms]"
          >
            <h2 className="flex items-center gap-2 text-sm font-black tracking-wide text-foreground uppercase">
              <Sliders className="size-4 text-secondary" />
              {tx("Szabályok")}
            </h2>

            <StartTokenSelector value={startingTokens} onChange={(v) => dispatch(setStartingTokens(v))} />
            {home?.profile && <details className="grid gap-2">
              <summary className="cursor-pointer font-bold">{tx("Mentett partibeállítások")}</summary>
              <label className="grid gap-1">{tx("Beállítás neve")}<input className="rounded-lg border-2 border-border bg-background p-2"
                maxLength={80} value={presetName} onChange={e => setPresetName(e.target.value)} /></label>
              <Button variant="outline" disabled={!presetName.trim()} onClick={async () => {
                try {
                  await playerApi("player", { action: "preset", name: presetName, rules: setup });
                  setHome(await playerHome()); setActivePreset(presetName); setNotice(tx("Partibeállítás mentve."));
                } catch (e) { setNotice(messageOf(e)); }
              }}>{tx("Beállítás mentése")}</Button>
              {home.presets.map(p => <Button key={p.name} variant="ghost" onClick={() => {
                dispatch(applyPreset(p.rules)); setPresetName(p.name); setActivePreset(p.name);
              }}>{tx("{0} betöltése", { "0": p.name })}</Button>)}
            </details>}
            {activePreset && <p>{tx("Betöltött beállítás · {0}", { "0": activePreset })}</p>}
            <WinnerCardsSelector value={winCondition} onChange={(v) => dispatch(setWinCondition(v))} />
            <FinalRoundRuleSelector value={finalRoundRule} onChange={(v) => dispatch(setFinalRoundRule(v))} />

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => {
                dispatch(setStartingTokens(2));
                dispatch(setWinCondition(3));
                dispatch(setFinalRoundRule("instant"));
              }}>{tx("Gyors parti")}</Button>
              <Button variant="outline" onClick={() => {
                dispatch(setStartingTokens(3));
                dispatch(setWinCondition(10));
                dispatch(setFinalRoundRule("complete"));
              }}>{tx("Hosszú parti")}</Button>
            </div>

            {!roomMode && deck !== "warmup" && <MusicModeSelector
              value={musicMode}
              onChange={(mode) => dispatch(setMusicMode(mode))}
              isSpotifyLoggedIn={isSpotifyLoggedIn}
              signIn={signIn}
            />}
          </Card>

          <Card className="flex min-h-0 flex-1 flex-col gap-4 p-4 sm:p-5 lg:max-w-md lg:overflow-hidden [animation:pop-in_0.4s_cubic-bezier(0.34,1.56,0.64,1)_backwards] [animation-delay:200ms]">
            <h2 className="flex items-center gap-2 text-sm font-black tracking-wide text-foreground uppercase">
              <Users className="size-4 text-accent" />
              {tx("Csapatok")}
            </h2>

            {roomMode ? <>
              <p>{tx("A csapatok a szoba megnyitása után a közös kijelző QR-kódjával csatlakozhatnak.")}</p>
              {lastRoom && <Button variant="outline" onClick={() => navigate("/buliszoba/" + lastRoom)}>{tx("Vissza a szobába")}</Button>}
            </> : <>
            <NewTeamInput onAddTeam={(name) => dispatch(addTeam({ id: crypto.randomUUID(), name, color: getUniqueTeamColor(teams) }))} />

            <div ref={teamListRef} style={teamListFadeStyle} className="min-h-0 flex-1 lg:overflow-y-auto">
              <TeamList teams={teams} onRemoveTeam={handleRemoveTeam} reorderTeams={handleReorderTeams} />
            </div>
            </>}
          </Card>
        </div>
      </main>

      <footer className="sticky bottom-0 flex items-center justify-between gap-3 border-t-2 border-border bg-background/90 pt-3 pr-[max(1rem,env(safe-area-inset-right))] pb-[calc(0.75rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] backdrop-blur-xl sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))]">
        {isStartDisabled && (
          <p className="absolute bottom-full left-0 mb-2 w-full px-4 text-right text-xs font-semibold text-secondary sm:px-6">
            {missingRequirements[0]}
          </p>
        )}

        <BackButton onClick={handleBack} />
        {notice && <p role="status" className="text-sm">{notice}</p>}
        {roomMode ? <Button disabled={isStartDisabled || starting} onClick={handleStart}>{tx("Szoba megnyitása")}</Button>
          : <StartGameButton disabled={isStartDisabled || starting} onClick={handleStart} />}
      </footer>
    </div>
  );
}
