"use client";

import StopAnswersSelector from "@/components/buzzer/StopAnswersSelector";
import FinalRoundRuleSelector from "@/app/setup/components/FinalRoundRuleSelector";
import GenreSelector from "@/app/setup/components/GenreSelector";
import MusicModeSelector from "@/app/setup/components/MusicModeSelector";
import RankSelector from "@/app/setup/components/RankSelector";
import SongsPerYearSelector from "@/app/setup/components/SongsPerYearSelector";
import WinnerCardsSelector from "@/app/setup/components/WinnerCardsSelector";
import YearRangeSelector from "@/app/setup/components/YearRangeSelector";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { pickSongs } from "@/lib/deckFilters";
import { applyNewFilters } from "@/lib/store/gameSlice";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { useEdgeFadeStyle } from "@/lib/useEdgeFade";
import { Eye, ListMusic, Settings, Sliders } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { setDisplayPrefs, useDisplayPrefs } from "./displayPrefs";
import { signIn } from "next-auth/react";
import { useSpotifyConnection } from "@/lib/spotifyConnection";
import { useMemo, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";

interface GameSettingsDialogProps {
  open: boolean;
  onClose: () => void;
}

export default function GameSettingsDialog({ open, onClose }: GameSettingsDialogProps) {
  const tx = useT();
  const dispatch = useAppDispatch();
  const { connected: isSpotifyLoggedIn } = useSpotifyConnection();

  const gameState = useAppSelector((s) => s.game);
  const prefs = useDisplayPrefs();
  // A game started from a saved list keeps its songs and rules; only the screen can be changed.
  const rulesEditable = !gameState.launch;

  const [localSettings, setLocalSettings] = useState({
    selectedGenres: gameState.selectedGenres,
    yearStart: gameState.yearStart,
    yearEnd: gameState.yearEnd,
    songsPerYear: gameState.songsPerYear,
    winCondition: gameState.winCondition,
    finalRoundRule: gameState.finalRoundRule,
    musicMode: gameState.musicMode,
    rank: gameState.rank ?? null,
  });
  const rankable = gameState.catalog.some((song) => song.popularity !== undefined);

  // Hány dal felelne meg a még nem alkalmazott (helyi) beállításoknak — ez adja a "nincs elég dal" ellenőrzés alapját.
  const matchingSongsCount = useMemo(() => {
    return pickSongs(gameState.catalog, { ...localSettings, songsPerArtist: gameState.songsPerArtist, songsPerAlbum: gameState.songsPerAlbum }).length;
  }, [gameState.catalog, gameState.songsPerArtist, gameState.songsPerAlbum, localSettings]);

  const trimmedTeamNames = gameState.teams.map((t) => t.name.trim().toLowerCase());
  const hasDuplicateTeamNames = new Set(trimmedTeamNames).size !== trimmedTeamNames.length;

  const missingRequirements = [
    hasDuplicateTeamNames && tx("A csapatnevek legyenek különbözők"),
    localSettings.selectedGenres.length === 0 && tx("Válassz legalább egy műfajt"),
    (!localSettings.yearStart || !localSettings.yearEnd) && tx("Adj meg érvényes évkört"),
    !!localSettings.yearStart &&
      !!localSettings.yearEnd &&
      localSettings.yearStart > localSettings.yearEnd &&
      tx("A kezdő év nem lehet későbbi a záró évnél"),
    matchingSongsCount < gameState.teams.length * 2 && tx("Kevés dal felel meg a szűrőknek"),
    !localSettings.winCondition && tx("Add meg a győzelemhez szükséges kártyaszámot"),
    localSettings.musicMode === "spotify" && !isSpotifyLoggedIn && tx("A folytatáshoz kapcsold össze a Spotify-fiókodat"),
  ].filter(Boolean) as string[];

  const isSaveDisabled = missingRequirements.length > 0;

  const handleSave = () => {
    if (isSaveDisabled) return;
    dispatch(applyNewFilters(localSettings));
    onClose();
  };

  // The ends of the year slider: what the party's list holds. A game started from a private list
  // keeps no catalogue in the browser, so its remaining songs stand in.
  const years = (gameState.catalog.length ? gameState.catalog : gameState.songs).map(song => Number(song.year)).filter(Boolean);
  const minYear = years.length ? Math.min(...years) : gameState.yearStart;
  const maxYear = years.length ? Math.max(...years) : gameState.yearEnd;

  const contentRef = useRef<HTMLDivElement>(null);
  const fadeStyle = useEdgeFadeStyle(contentRef, "y");

  return (
    <Dialog open={open} onOpenChange={onClose}>
      {/* The title and the save button stay put; only what is between them may scroll. */}
      <DialogContent className="flex max-h-[92dvh] flex-col sm:max-w-2xl lg:max-w-5xl">
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-primary/10 shadow-press-sm shadow-primary-deep">
              <Settings className="size-4 text-primary" />
            </span>
            {tx("Játékbeállítások")}
          </DialogTitle>
        </DialogHeader>

        {/* Two panels, like Setup. Stacks to one column below sm. */}
        <div ref={contentRef} style={fadeStyle} className="min-h-0 overflow-y-auto pb-2">
          {/* These take effect at once, without the save button. */}
          <Card className="mb-4 gap-3 p-4">
            <h3 className="flex items-center gap-2 text-xs font-black tracking-wide text-foreground uppercase">
              <Eye className="size-4 text-accent" />
              {tx("Megjelenítés")}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-bold">
                {tx("QR-kód zene közben")}
                <Switch checked={prefs.qrWhilePlaying} onCheckedChange={(qrWhilePlaying) => setDisplayPrefs({ qrWhilePlaying })} />
              </label>
              <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-bold">
                {tx("Népszerűség a megfejtésnél")}
                <Switch checked={prefs.popularity} onCheckedChange={(popularity) => setDisplayPrefs({ popularity })} />
              </label>
              <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-bold">
                {tx("Stop gomb (tudom a dalt)")}
                <Switch checked={prefs.buzzer} onCheckedChange={(buzzer) => setDisplayPrefs({ buzzer })} />
              </label>
            </div>
            {prefs.buzzer && <StopAnswersSelector />}
          </Card>

          {rulesEditable && <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card className="gap-4 p-4 lg:col-span-2">
              <h3 className="flex items-center gap-2 text-xs font-black tracking-wide text-foreground uppercase">
                <ListMusic className="size-4 text-primary" />
                {tx("Zenei beállítások")}
              </h3>

              <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-5">
                <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-3">
                  <GenreSelector
                    genres={gameState.genres}
                    selected={localSettings.selectedGenres}
                    onChange={(list) => setLocalSettings((s) => ({ ...s, selectedGenres: list }))}
                  />
                </div>

                <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-3">
                  <YearRangeSelector
                    yearStart={localSettings.yearStart}
                    yearEnd={localSettings.yearEnd}
                    min={minYear}
                    max={maxYear}
                    onStartChange={(v) => setLocalSettings((s) => ({ ...s, yearStart: v }))}
                    onEndChange={(v) => setLocalSettings((s) => ({ ...s, yearEnd: v }))}
                  />

                  {rankable && <RankSelector value={localSettings.rank} onChange={(v) => setLocalSettings((s) => ({ ...s, rank: v }))} />}
                  {!(rankable && localSettings.rank) &&
                    <SongsPerYearSelector value={localSettings.songsPerYear} onChange={(v) => setLocalSettings((s) => ({ ...s, songsPerYear: v }))} />}

                  <MusicModeSelector
                    value={localSettings.musicMode}
                    onChange={(mode) => setLocalSettings((s) => ({ ...s, musicMode: mode }))}
                    isSpotifyLoggedIn={isSpotifyLoggedIn}
                    signIn={signIn}
                  />
                </div>
              </div>
            </Card>

            <Card className="gap-4 p-4">
              <h3 className="flex items-center gap-2 text-xs font-black tracking-wide text-foreground uppercase">
                <Sliders className="size-4 text-secondary" />
                {tx("Játékszabályok")}
              </h3>

              <WinnerCardsSelector value={localSettings.winCondition} onChange={(v) => setLocalSettings((s) => ({ ...s, winCondition: v }))} />

              <FinalRoundRuleSelector
                value={localSettings.finalRoundRule}
                onChange={(v) => setLocalSettings((s) => ({ ...s, finalRoundRule: v }))}
              />
            </Card>
          </div>}
        </div>

        {!rulesEditable ? (
          <DialogFooter className="shrink-0"><Button type="button" onClick={onClose}>{tx("Kész")}</Button></DialogFooter>
        ) : <DialogFooter className="shrink-0 flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-end">
          {isSaveDisabled && <p className="text-right text-xs font-semibold text-secondary">{missingRequirements[0]}</p>}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {tx("Mégse")}
            </Button>

            <Button type="button" onClick={handleSave} disabled={isSaveDisabled}>
              {tx("Módosítások mentése")}
            </Button>
          </div>
        </DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}
