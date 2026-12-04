"use client";

import { SectionTitle } from "@/components/layout/section";
import StickyActionBar from "@/components/layout/sticky-action-bar";
import AppShell from "@/components/shell/AppShell";
import { useShelfOptions } from "@/components/shelfOptions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { genreLabel } from "@/lib/genreLabels";
import { Select } from "@/components/ui/select";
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
import { Disc3, Hourglass, ListMusic, Sliders, Users, Zap } from "lucide-react";
import { signIn, useSession } from "next-auth/react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { warmupDeck } from "@/lib/warmupDeck";
import BackButton from "./components/BackButton";
import FinalRoundRuleSelector from "./components/FinalRoundRuleSelector";
import GenreSelector from "./components/GenreSelector";
import MusicModeSelector from "./components/MusicModeSelector";
import SavedPresets from "./components/SavedPresets";
import SettingsPanel from "./components/SettingsPanel";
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
  const [activePreset, setActivePreset] = useState("");
  const [starting, setStarting] = useState(false);
  const lastRoom = useSyncExternalStore(subscribeLastRoom,
    () => roomMode ? localStorage.getItem(lastRoomKey) : null, () => null);
  const [retry, setRetry] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const shelfChoices = useShelfOptions(home?.decks ?? []);

  const { status } = useSession();
  const isSpotifyLoggedIn = status === "authenticated";

  const setup = useAppSelector(s => s.setup);
  const { deck = "catalog", genre, genres, yearStart, yearEnd, minAvailableYear, maxAvailableYear, songsPerYear, startingTokens, winCondition, teams, musicMode, finalRoundRule } = setup;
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
    !!catalog && genre.length === 0 && tx("Válassz legalább egy műfajt"),
    (!yearStart || !yearEnd) && tx("Adj meg érvényes évkört"),
    !!yearStart && !!yearEnd && yearStart > yearEnd && tx("A kezdő év nem lehet későbbi a záró évnél"),
    !catalog && tx("Várd meg, amíg betölt a lista"),
    songCount < (roomMode ? 4 : teams.length * 2) && tx("Kevés a dal. Bővítsd az évkört, válassz több műfajt vagy nagyobb listát."),
    !winCondition && tx("Add meg a győzelemhez szükséges kártyaszámot"),
    !roomMode && musicMode === "spotify" && !isSpotifyLoggedIn && tx("A folytatáshoz kapcsold össze a Spotify-fiókodat"),
  ].filter(Boolean) as string[];

  const isStartDisabled = missingRequirements.length > 0;

  // What a phone shows in place of the two settings panels.
  const genreSummary = !catalog ? tx("Lista betöltése…")
    : genre.length === 0 ? tx("Válassz legalább egy műfajt")
    : genre.length === genres.length ? tx("Minden műfaj")
    : genre.length <= 3 ? genre.map(genreLabel).join(", ")
    : tx("{0} műfaj", { "0": genre.length });
  const musicSummary = [
    genreSummary,
    `${yearStart}–${yearEnd}`,
    !roomMode && deck !== "warmup" && (musicMode === "spotify" ? "Spotify" : tx("QR-kód")),
    catalog && tx("{0} dal", { "0": songCount }),
  ].filter(Boolean).join(" · ");
  const rulesSummary = `${tx("{0} kártya · {1} token", { "0": winCondition, "1": startingTokens })} · ${
    finalRoundRule === "instant" ? tx("Azonnali befejezés") : tx("Az utolsó kör végigjátszása")}`;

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
  const teamListRef = useRef<HTMLDivElement>(null);
  const teamListFadeStyle = useEdgeFadeStyle(teamListRef, "y");

  return (
    <AppShell
      focus
      homeLink={false}
      fill
      width="full"
      title={roomMode ? tx("Buliszoba") : tx("Játékbeállítások")}
      mainRef={mainRef}
      mainStyle={mainFadeStyle}
      mainClassName="block place-content-center overflow-y-auto py-4 short:py-3 fit:overflow-hidden"
      bottomBar={
        <StickyActionBar hint={isStartDisabled ? missingRequirements[0] : undefined}>
          <BackButton onClick={handleBack} />
          {notice && <p role="status" className="text-sm">{notice}</p>}
          {roomMode ? <Button disabled={isStartDisabled || starting} onClick={handleStart}>{tx("Szoba megnyitása")}</Button>
            : <StartGameButton disabled={isStartDisabled || starting} onClick={handleStart} />}
        </StickyActionBar>
      }
    >
        <div className="mx-auto flex h-fit w-full flex-col items-stretch gap-3 md:grid md:max-w-3xl md:grid-cols-2 md:items-start md:gap-5 lg:flex lg:max-h-full lg:max-w-[1600px] lg:flex-row lg:items-stretch lg:justify-center tv:lg:max-w-none">
          <div className="flex flex-col gap-3 md:gap-5 lg:contents">
            <SettingsPanel title={tx("Zene")} icon={ListMusic} iconClassName="text-primary" summary={musicSummary} className="xl:w-[34rem] 2xl:w-[42rem] tv:lg:w-auto! tv:lg:min-w-0 tv:lg:flex-[5_1_0%]">
              {/* On a wide screen the controls stand in two columns, so none of them needs scrolling to. */}
              <div className="flex flex-col gap-4 xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-5 tv:max-2xl:flex! tv:max-2xl:items-stretch!">
              <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-3">
              <Field label={tx("Lejátszási lista")}>
                <Select value={deck} options={[
                  { group: tx("Kiemeltek"), options: [
                    { value: "catalog", label: tx("Teljes katalógus") },
                    { value: "warmup", label: tx("Klasszikus mintalista") },
                  ] },
                  ...shelfChoices,
                ]} onValueChange={(next) => {
                  setLoadError(false);
                  setCatalogResult(undefined);
                  dispatch(setDeck(next));
                }} />
              </Field>
              {!catalog && (loadError ? (
                <div role="alert" className="space-y-2 text-sm">
                  <p>{tx("Nem sikerült betölteni a daltárat.")}</p>
                  <Button variant="outline" onClick={() => { setLoadError(false); setRetry(retry + 1); }}>{tx("Újrapróbálás")}</Button>
                </div>
              ) : <p role="status" className="flex items-center gap-2 text-sm"><Disc3 className="size-4 animate-spin motion-reduce:animate-none" />{" "}{tx("Lista betöltése…")}</p>)}

              <GenreSelector genres={genres} selected={genre} onChange={(list) => dispatch(setGenre(list))} />
              </div>

              <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-3">
              <YearRangeSelector
                yearStart={yearStart}
                yearEnd={yearEnd}
                min={minAvailableYear}
                max={maxAvailableYear}
                onStartChange={(v) => dispatch(setYearStart(v))}
                onEndChange={(v) => dispatch(setYearEnd(v))}
              />

              <SongsPerYearSelector value={songsPerYear} onChange={(v) => dispatch(setSongsPerYear(v))} />

              {!roomMode && deck !== "warmup" && <MusicModeSelector
                value={musicMode}
                onChange={(mode) => dispatch(setMusicMode(mode))}
                isSpotifyLoggedIn={isSpotifyLoggedIn}
                signIn={signIn}
              />}

              <p className="text-xs font-semibold text-muted-foreground">{tx("{0} dal felel meg a szűrőknek.", { "0": songCount })}</p>
              </div>
              </div>
            </SettingsPanel>

            <SettingsPanel title={tx("Szabályok")} icon={Sliders} iconClassName="text-secondary" summary={rulesSummary} className="[animation-delay:100ms] xl:w-80 2xl:w-96 tv:lg:w-auto! tv:lg:min-w-0 tv:lg:flex-[3_1_0%]">
              {home?.profile && <SavedPresets
                presets={home.presets}
                active={activePreset}
                onLoad={preset => { dispatch(applyPreset(preset.rules)); setActivePreset(preset.name); }}
                onSave={async name => {
                  try {
                    await playerApi("player", { action: "preset", name, rules: setup });
                    setHome(await playerHome()); setActivePreset(name); setNotice(tx("Partibeállítás mentve."));
                  } catch (e) { setNotice(messageOf(e)); }
                }}
              />}

              <div className="grid grid-cols-2 gap-2 tv:max-2xl:grid-cols-1">
                <Button variant="outline" onClick={() => {
                  dispatch(setStartingTokens(2));
                  dispatch(setWinCondition(3));
                  dispatch(setFinalRoundRule("instant"));
                }}><Zap />{tx("Gyors parti")}</Button>
                <Button variant="outline" onClick={() => {
                  dispatch(setStartingTokens(3));
                  dispatch(setWinCondition(10));
                  dispatch(setFinalRoundRule("complete"));
                }}><Hourglass />{tx("Hosszú parti")}</Button>
              </div>

              <StartTokenSelector value={startingTokens} onChange={(v) => dispatch(setStartingTokens(v))} />
              <WinnerCardsSelector value={winCondition} onChange={(v) => dispatch(setWinCondition(v))} />
              <FinalRoundRuleSelector value={finalRoundRule} onChange={(v) => dispatch(setFinalRoundRule(v))} />
            </SettingsPanel>
          </div>

          {/* The teams come first on a phone: with the default settings, naming them is all it takes. */}
          <Card className="order-first flex min-h-0 flex-col gap-4 p-4 animate-pop-in [animation-delay:200ms] sm:p-5 md:order-none lg:max-w-md lg:flex-1 lg:overflow-hidden tv:lg:min-w-0 tv:lg:max-w-none! tv:lg:flex-[3_1_0%]">
            <SectionTitle icon={Users} iconClassName="text-accent">{tx("Csapatok")}</SectionTitle>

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
    </AppShell>
  );
}
