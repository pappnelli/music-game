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
import { loadCatalog, loadSpotifyLists } from "@/lib/songLoader";
import { pickSongs, withinPopularity } from "@/lib/deckFilters";
import { playerApi, playerHome, messageOf, privateKey } from "@/lib/playerClient";
import type { PlayerHome, DeckView } from "@/lib/playerTypes";
import { lastRoomKey, roomApi } from "@/lib/roomClient";
import { loadSavedGame, type GameState } from "@/lib/store/gameSlice";
import { clearAbortedStatus, type Song, type Team as GameTeam, shuffleSongs, startGame } from "@/lib/store/gameSlice";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  addTeam,
  applyPreset,
  initFiltersFromCatalog,
  removeTeam,
  restoreTeam,
  reorderTeams,
  setDeck,
  setFinalRoundRule,
  setGenre,
  setMusicMode,
  setPodium,
  setRank,
  setSongsPerYear,
  setSongsPerArtist,
  setSongsPerAlbum,
  setPopularity,
  setSpotifyLists,
  setStartingTokens,
  setTieBreak,
  setWinCondition,
  setYearEnd,
  setYearStart,
  Team,
} from "@/lib/store/setupSlice";
import { getUniqueTeamColor } from "@/lib/teamColors";
import { assignLook, profileLook } from "@/lib/playerLook";
import PlayerAvatar from "@/components/PlayerAvatar";
import { useAppNavigate } from "@/lib/useAppNavigate";
import { useEdgeFadeStyle } from "@/lib/useEdgeFade";
import { Disc3, Hourglass, ListMusic, Sliders, Users, Zap } from "lucide-react";
import { signIn } from "next-auth/react";
import { useSpotifyConnection } from "@/lib/spotifyConnection";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { warmupDeck } from "@/lib/warmupDeck";
import BackButton from "./components/BackButton";
import FinalRoundRuleSelector from "./components/FinalRoundRuleSelector";
import StopAnswersSelector from "@/components/buzzer/StopAnswersSelector";
import GenreSelector from "./components/GenreSelector";
import MusicModeSelector from "./components/MusicModeSelector";
import SavedPresets from "./components/SavedPresets";
import SettingsPanel from "./components/SettingsPanel";
import NewTeamInput from "./components/NewTeamInput";
import PodiumSelector from "./components/PodiumSelector";
import RankSelector from "./components/RankSelector";
import SongsPerYearSelector from "./components/SongsPerYearSelector";
import StartGameButton from "./components/StartGameButton";
import StartTokenSelector from "./components/StartTokenSelector";
import TeamList from "./components/TeamList";
import TieBreakSelector from "./components/TieBreakSelector";
import WinnerCardsSelector from "./components/WinnerCardsSelector";
import PopularitySelector from "./components/PopularitySelector";
import SongLimitsSelector from "./components/SongLimitsSelector";
import SpotifyListsPicker from "./components/SpotifyListsPicker";
import YearRangeSelector from "./components/YearRangeSelector";
import FingerTeamPicker from "./components/FingerTeamPicker";
import PartyStatsButton from "@/components/stats/PartyStatsButton";
import { useT } from "@/lib/i18n/client";
import { toast } from "@/components/ui/use-toast";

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
  const [loadError, setLoadError] = useState<false | string>(false);
  const shelfChoices = useShelfOptions(home?.decks ?? []);

  // Connected through the profile's stored link, or this browser's sign-in (unless its token can no longer be refreshed).
  const { connected: isSpotifyLoggedIn } = useSpotifyConnection();

  const setup = useAppSelector(s => s.setup);
  const { deck = "catalog", genre, genres, yearStart, yearEnd, minAvailableYear, maxAvailableYear, songsPerYear, startingTokens, winCondition, teams, musicMode, finalRoundRule, tieBreak = "values", podium = false, rank = null, songsPerArtist = null, songsPerAlbum = null, popularity = null, spotifyLists } = setup;
  const listIds = deck === "spotify" ? (spotifyLists ?? []).map(list => list.id).join(",") : "";
  const sourceKey = deck === "spotify" ? deck + ":" + listIds : deck;
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("pakli");
    if (id) dispatch(setDeck(id));
    playerHome().then(setHome).catch(() => {});
  }, [dispatch]);

  const gameStatus = useAppSelector((s) => s.game.status);
  const catalog = catalogResult?.deck === sourceKey ? catalogResult.songs : undefined;
  const songCount = useMemo(
    () => pickSongs(catalog ?? [], { selectedGenres: genre, yearStart, yearEnd, songsPerYear, rank, songsPerArtist, songsPerAlbum, popularity }).length,
    [catalog, genre, yearStart, yearEnd, songsPerYear, rank, songsPerArtist, songsPerAlbum, popularity],
  );
  const rankable = useMemo(() => !!catalog?.some((song) => song.popularity !== undefined), [catalog]);
  const ranking = rankable && rank;

  const trimmedTeamNames = teams.map((t) => t.name.trim().toLowerCase());
  const hasDuplicateTeamNames = new Set(trimmedTeamNames).size !== trimmedTeamNames.length;

  const missingRequirements = [
    !roomMode && teams.length < 2 && tx("Adj hozzá legalább két csapatot"),
    !roomMode && hasDuplicateTeamNames && tx("A csapatnevek legyenek különbözők"),
    roomMode && deck === "spotify" && tx("A buliszobához válassz másik lejátszási listát"),
    deck === "spotify" && !listIds && tx("Válassz legalább egy Spotify-lejátszólistát"),
    !!catalog && (deck !== "spotify" || !!listIds) && genre.length === 0 && tx("Válassz legalább egy műfajt"),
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
    ranking && tx("{0}–{1}. hely", { "0": ranking.from, "1": ranking.to }),
    popularity && tx("Népszerűség: {0}–{1}", { "0": popularity.min, "1": popularity.max }),
    !roomMode && deck !== "warmup" && (musicMode === "spotify" ? "Spotify" : tx("QR-kód")),
    catalog && tx("{0} dal", { "0": songCount }),
  ].filter(Boolean).join(" · ");
  const rulesSummary = `${tx("{0} kártya · {1} token", { "0": winCondition, "1": startingTokens })} · ${
    finalRoundRule === "instant" ? tx("Azonnali befejezés") : tx("Az utolsó kör végigjátszása")}`;

  useEffect(() => {
    let cancelled = false;
    async function loadDeck() {
      try {
        const privateDeck = !["warmup", "catalog", "spotify"].includes(deck)
          ? await playerApi<DeckView>("decks", { action: "view", id: deck }) : undefined;
        const songs = privateDeck?.songs ?? (deck === "warmup" ? warmupDeck
          : deck === "spotify" ? await loadSpotifyLists(listIds ? listIds.split(",") : []) : await loadCatalog());
        if (cancelled) return;
        dispatch(initFiltersFromCatalog(songs));
        setCatalogResult({ deck: sourceKey, songs, version: privateDeck?.version });
      } catch (e) {
        if (!cancelled) setLoadError(deck === "spotify" ? messageOf(e) : tx("Nem sikerült betölteni a daltárat."));
      }
    }
    void loadDeck();
    return () => { cancelled = true; };
  }, [deck, listIds, sourceKey, dispatch, retry, tx]);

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
        const room = await roomApi<{ id: string }>("", { rules: { ...setup, deck, musicMode: "qr", tieBreak }, version: catalogResult?.version });
        localStorage.setItem(lastRoomKey, room.id);
        navigate("/buliszoba/" + room.id);
      } catch (e) { setNotice(messageOf(e)); }
      finally { setStarting(false); }
      return;
    }
    if (catalogResult?.version) {
      setStarting(true);
      try {
        const game = await playerApi<GameState>("decks", { action: "start", id: deck, version: catalogResult.version, mode: "party", rules: { ...setup, tieBreak } });
        localStorage.setItem(privateKey("party"), game.launch!.id);
        dispatch(loadSavedGame(game));
        navigate("/game", tx("Indul a játék…"));
      } catch (e) { setNotice(messageOf(e)); }
      finally { setStarting(false); }
      return;
    }
    setStarting(true);
    try {
      const freshCatalog = deck === "catalog" ? await loadCatalog() : catalog;
      const freshSongs = pickSongs(shuffleSongs(freshCatalog), { selectedGenres: genre, yearStart, yearEnd, songsPerYear, rank, songsPerArtist, songsPerAlbum, popularity });
      if (freshSongs.length < teams.length * 2) throw new Error(tx("A daltár változott. Bővítsd a szűrőket, vagy válassz másik listát."));
      localStorage.removeItem(privateKey("party"));
      const initializedTeams: GameTeam[] = teams.map((team) => ({
        id: team.id,
        name: team.name,
        color: team.color,
        // Not part of the slice's type: the icon rides along on the team object to the tokens.
        ...{ icon: (team as { icon?: string }).icon },
        members: team.members,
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
          songsPerArtist,
          songsPerAlbum,
          songs: freshSongs,
          // Changing the filters during the game must not bring back what the popularity range left out.
          catalog: withinPopularity(freshCatalog, popularity),
          teams: initializedTeams,
          startingTokens: startingTokens,
          winCondition: winCondition,
          musicMode: musicMode,
          finalRoundRule,
          tieBreak,
          podium,
          rank,
        }),
      );

      navigate("/game", tx("Indul a játék…"));
    } catch (e) { setNotice(messageOf(e)); }
    finally { setStarting(false); }
  }

  const profile = home?.profile;
  const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase("hu") === b.trim().toLocaleLowerCase("hu");
  function handleAddTeam(name: string) {
    // The signed-in player's own team starts out as their profile's record, as far as it is free.
    const look = profile && sameName(name, profile.name)
      ? assignLook(profileLook(profile), teams)
      : { color: getUniqueTeamColor(teams) };
    dispatch(addTeam({ id: crypto.randomUUID(), name, ...look }));
  }

  function handleRemoveTeam(id: string) {
    const index = teams.findIndex(team => team.id === id);
    const team = teams[index];
    if (!team) return;
    dispatch(removeTeam(id));
    toast(tx("{0} törölve.", { "0": team.name }), { label: tx("Visszavonás"), run: () => dispatch(restoreTeam({ team, index })) });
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
      title={roomMode ? tx("Buliszoba") : tx("Új parti")}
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
            <SettingsPanel title={tx("Zene")} icon={ListMusic} iconClassName="text-primary" summary={musicSummary} quick={genres.length > 0 && <GenreSelector row genres={genres} selected={genre} onChange={(list) => dispatch(setGenre(list))} />} className="xl:w-[34rem] 2xl:w-[42rem] tv:lg:w-auto! tv:lg:min-w-0 tv:lg:flex-[5_1_0%]">
              {/* On a wide screen the controls stand in two columns, so none of them needs scrolling to. */}
              <div className="flex flex-col gap-4 xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-5 tv:max-2xl:flex! tv:max-2xl:items-stretch!">
              <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-3">
              <Field label={tx("Lejátszási lista")}>
                <Select value={deck} options={[
                  { group: tx("Kiemeltek"), options: [
                    { value: "catalog", label: tx("Teljes katalógus") },
                    { value: "warmup", label: tx("Klasszikus mintalista") },
                  ] },
                  ...(roomMode ? [] : [{ group: "Spotify", options: [{ value: "spotify", label: tx("Spotify-lejátszólistáim") }] }]),
                  ...shelfChoices,
                ]} onValueChange={(next) => {
                  setLoadError(false);
                  setCatalogResult(undefined);
                  dispatch(setDeck(next));
                }} />
              </Field>
              {deck === "spotify" && <SpotifyListsPicker value={spotifyLists ?? []} onChange={(lists) => {
                setLoadError(false);
                dispatch(setSpotifyLists(lists));
              }} />}
              {!catalog && (loadError ? (
                <div role="alert" className="space-y-2 text-sm">
                  <p>{loadError}</p>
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

              {rankable && <RankSelector value={rank} onChange={(v) => dispatch(setRank(v))} />}
              {(rankable || popularity) && <PopularitySelector value={popularity} onChange={(v) => dispatch(setPopularity(v))} />}
              {!ranking && <SongsPerYearSelector value={songsPerYear} onChange={(v) => dispatch(setSongsPerYear(v))} />}
              <SongLimitsSelector perArtist={songsPerArtist} perAlbum={songsPerAlbum}
                onArtistChange={(v) => dispatch(setSongsPerArtist(v))} onAlbumChange={(v) => dispatch(setSongsPerAlbum(v))} />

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

            <SettingsPanel title={tx("Szabályok")} icon={Sliders} iconClassName="text-secondary" summary={rulesSummary} quick={<WinnerCardsSelector value={winCondition} onChange={(v) => dispatch(setWinCondition(v))} />} className="[animation-delay:100ms] xl:w-80 2xl:w-96 tv:lg:w-auto! tv:lg:min-w-0 tv:lg:flex-[3_1_0%]">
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
              <PodiumSelector value={podium} onChange={(v) => dispatch(setPodium(v))} />
              <TieBreakSelector value={tieBreak} onChange={(v) => dispatch(setTieBreak(v))} />
              {/* A room has its own choice, made in its lobby. */}
              {!roomMode && <StopAnswersSelector />}
            </SettingsPanel>
          </div>

          {/* The teams come first on a phone: with the default settings, naming them is all it takes. */}
          <Card className="order-first flex min-h-0 flex-col gap-4 p-4 animate-pop-in [animation-delay:200ms] sm:p-5 md:order-none lg:max-w-md lg:flex-1 lg:overflow-hidden tv:lg:min-w-0 tv:lg:max-w-none! tv:lg:flex-[3_1_0%]">
            <SectionTitle icon={Users} iconClassName="text-accent">{tx("Csapatok")}</SectionTitle>

            {roomMode ? <>
              <p>{tx("A csapatok a szoba megnyitása után a közös kijelző QR-kódjával csatlakozhatnak.")}</p>
              {lastRoom && <Button variant="outline" onClick={() => navigate("/buliszoba/" + lastRoom)}>{tx("Vissza a szobába")}</Button>}
            </> : <>
              <NewTeamInput onAddTeam={handleAddTeam} />
              {profile && !teams.some((team) => sameName(team.name, profile.name)) && (
                <Button type="button" variant="outline" onClick={() => handleAddTeam(profile.name)}>
                  <PlayerAvatar size={24} color={profile.avatar} icons={profile.icons} />{tx("Én is játszom")}
                </Button>
              )}

              <div ref={teamListRef} style={teamListFadeStyle} className="min-h-0 flex-1 lg:overflow-y-auto">
                <TeamList teams={teams} onRemoveTeam={handleRemoveTeam} reorderTeams={handleReorderTeams} />
              </div>
              <div className="flex shrink-0 flex-wrap justify-center gap-2 pb-1.5">
                <FingerTeamPicker />
                <PartyStatsButton dayOnly />
              </div>
            </>}
          </Card>
        </div>
    </AppShell>
  );
}
