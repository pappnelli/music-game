"use client";

import { TeamDisc } from "@/components/Disc";
import { Card } from "@/components/ui/card";
import { useSpotify } from "@/components/SpotifyPlayerProvider";
import { RootState } from "@/lib/store";
import { cn } from "@/lib/utils";
import { clearGuesses, drawNewCard, nextRound, setShowSolution, Song, Team, TokenPlacement, undo } from "@/lib/store/gameSlice";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { useEdgeFadeStyle } from "@/lib/useEdgeFade";
import { Check, Eraser, Eye, LucideIcon, Play, Radio, Shuffle, SkipForward, Trophy, Undo2 } from "lucide-react";
import { signIn } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useDispatch, useSelector, useStore } from "react-redux";
import { togglePlaybackEvent } from "@/lib/shortcuts";
import { playSound } from "@/lib/sounds";
import { useT } from "@/lib/i18n/client";

interface ActionsPanelProps {
  showSolution: boolean;
  currentSong: Song | null;
  cardPosition: number | null;
  teams: Team[];
  usedTokens: TokenPlacement[];
  currentTeamId: string | null;
}

interface ActionTileProps {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** The longer name, where the visible one is cut short. */
  name?: string;
  shortcut?: string;
}

function ActionTile({ icon: Icon, label, onClick, disabled, name, shortcut }: ActionTileProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={name}
      title={name}
      data-shortcut={shortcut}
      className="flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-md border-2 border-border bg-card px-1 py-1.5 text-center text-[0.7rem] leading-tight font-black text-muted-foreground uppercase outline-none focus-visible:ring-3 focus-visible:ring-ring/60 fit:min-h-14 fit:text-xs shadow-press-sm transition-[color,background-color,border-color,box-shadow,opacity,translate,scale,rotate] hover:border-primary/50 hover:text-primary active:translate-y-[3px] active:shadow-none disabled:pointer-events-none disabled:opacity-40 disabled:shadow-none"
    >
      <Icon className="size-4 shrink-0" />
      <span className="max-w-full wrap-anywhere">{label}</span>
    </button>
  );
}

export default function ActionsPanel({ showSolution, currentSong, cardPosition, teams, usedTokens, currentTeamId }: ActionsPanelProps) {
  const tx = useT();
  const { deviceId, play, togglePlayback } = useSpotify();

  const dispatch = useDispatch();
  const store = useStore<RootState>();

  const musicMode = useSelector((state: RootState) => state.game.musicMode);
  const lastStep = useSelector((state: RootState) => state.game.history?.at(-1));

  const [failure, setFailure] = useState<{ track: string; reason: "failed" | "login" } | null>(null);
  const autoPlayed = useRef<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);

  const actionsRef = useRef<HTMLDivElement>(null);
  const actionsFadeStyle = useEdgeFadeStyle(actionsRef, "y");
  const teamsRef = useRef<HTMLDivElement>(null);

  const spotifyId = currentSong?.spotifyId?.split("/").pop()?.split("?")[0];

  const handlePlayMusic = useCallback(async () => {
    const track = spotifyId ?? "missing";
    const result = spotifyId ? await play(spotifyId) : "failed";
    setFailure(result === "ok" ? null : { track, reason: result });
  }, [play, spotifyId]);

  // Each round's track starts by itself once. A reconnect or token refresh must not restart it.
  useEffect(() => {
    if (!spotifyId || !deviceId || musicMode !== "spotify" || autoPlayed.current === spotifyId) return;
    autoPlayed.current = spotifyId;
    void handlePlayMusic();
  }, [handlePlayMusic, spotifyId, deviceId, musicMode]);

  // Space bar in Spotify mode: pause or resume the round's track, or start it if it is not loaded.
  useEffect(() => {
    if (musicMode !== "spotify" || !spotifyId || showSolution) return;
    async function toggle() {
      if (!(await togglePlayback(spotifyId!).catch(() => false))) await handlePlayMusic();
    }
    const listener = () => void toggle();
    window.addEventListener(togglePlaybackEvent, listener);
    return () => window.removeEventListener(togglePlaybackEvent, listener);
  }, [musicMode, spotifyId, showSolution, togglePlayback, handlePlayMusic]);

  const handleUndo = () => {
    setSelectedTeamId(null);
    dispatch(undo());
  };

  const handleDrawNewCard = () => {
    dispatch(drawNewCard());
  };

  const handleReveal = () => {
    dispatch(setShowSolution(true));
    playSound(store.getState().game.roundWinnerId ? "success" : "error");
  };

  const handleNextRound = () => {
    dispatch(nextRound({ tokenWinnerId: selectedTeamId }));
    const { status, winnerIds } = store.getState().game;
    if (status === "finished" && winnerIds.length) playSound("win");
    setSelectedTeamId(null);
  };

  if (!currentSong) return null;

  const currentIdx = teams.findIndex((t) => t.id === currentTeamId);
  const rotatedTeams = currentIdx >= 0 ? [...teams.slice(currentIdx), ...teams.slice(0, currentIdx)] : teams;

  const undoName = tx("Visszavonás{0}", { "0": lastStep ? ` · ${tx(lastStep.label)}` : "" });
  const failedReason = failure?.track === (spotifyId ?? "missing") ? failure.reason : null;
  const playFailed = failedReason !== null;

  return (
    <Card className="flex min-h-0 flex-col gap-2 p-2 tablet-land:h-full tablet-land:p-3 fit:h-full fit:gap-3">
      <h2 className="hidden shrink-0 items-center gap-2 px-1 text-xs font-black tracking-wide text-foreground uppercase fit:flex">
        {showSolution ? <Trophy className="size-4 text-secondary" /> : <Radio className="size-4 text-primary" />}
        {showSolution ? tx("Bónusztoken") : tx("Kör műveletei")}
      </h2>

      {!showSolution ? (
        <div
          ref={actionsRef}
          style={actionsFadeStyle}
          className="flex min-h-0 flex-col gap-2 overflow-x-hidden pb-1 tablet-land:flex-1 tablet-land:justify-center tablet-land:overflow-y-auto fit:flex-1 fit:justify-center fit:gap-3 fit:overflow-y-auto"
        >
          <Button
            type="button"
            size="lg"
            data-shortcut="reveal"
            disabled={cardPosition === null}
            onClick={handleReveal}
            className="w-full shrink-0 tv:h-16 tv:text-lg"
          >
            <Eye className="size-5" />
            {tx("Megfejtés felfedése")}
          </Button>

          <div className="grid shrink-0 grid-cols-4 gap-2 tablet-land:grid-cols-2 fit:grid-cols-2">
            <ActionTile icon={Play} label={playFailed ? tx("Újrapróbálás") : tx("Lejátszás")} onClick={handlePlayMusic} disabled={musicMode !== "spotify"} />
            <ActionTile icon={Shuffle} label={tx("Dalcsere")} onClick={handleDrawNewCard} />
            <ActionTile icon={Eraser} label={tx("Tippek törlése")} onClick={() => dispatch(clearGuesses())} disabled={cardPosition === null && usedTokens.length === 0} />
            <ActionTile icon={Undo2} label={tx("Visszavonás{0}", { "0": "" })} name={undoName} shortcut="undo" onClick={handleUndo} disabled={!lastStep} />
          </div>
          {musicMode === "spotify" && failedReason === "failed" &&
            <p role="alert" className="text-xs">{tx("A hang nem indult el. Próbáld újra, vagy válaszd a dalcserét.")}</p>}
          {musicMode === "spotify" && failedReason === "login" && <>
            <p role="alert" className="text-xs">{tx("A Spotify-bejelentkezés lejárt. Csatlakoztasd újra.")}</p>
            <Button type="button" variant="secondary" className="w-full shrink-0" onClick={() => signIn("spotify", { callbackUrl: "/game?playback=active" })}>
              {tx("Spotify újracsatlakoztatása")}
            </Button>
          </>}
        </div>
      ) : (
        <div className="flex min-h-0 flex-col gap-2 pb-1 tablet-land:flex-1 fit:flex-1 fit:gap-2.5">
          <span className="shrink-0 px-1 text-xs font-semibold text-muted-foreground">{tx("Ki találta el a címet és az előadót?")}</span>

          <div
            ref={teamsRef}
            className="flex min-w-0 gap-1.5 overflow-x-auto pb-1 max-sm:grid max-sm:grid-cols-2 max-sm:overflow-x-visible tablet-land:flex-1 tablet-land:flex-col tablet-land:overflow-x-hidden tablet-land:overflow-y-auto fit:flex-1 fit:flex-col fit:overflow-x-hidden fit:overflow-y-auto"
          >
            {rotatedTeams.map((team) => {
              const isSelected = selectedTeamId === team.id;
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => setSelectedTeamId(isSelected ? null : team.id)}
                  aria-pressed={isSelected}
                  style={
                    isSelected
                      ? {
                          borderColor: team.color,
                          backgroundColor: `color-mix(in oklch, ${team.color}, transparent 88%)`,
                          boxShadow: `0 3px 0 0 color-mix(in oklch, ${team.color}, black 25%)`,
                        }
                      : undefined
                  }
                  className={cn(
                    "relative mb-1 flex min-h-11 w-40 shrink-0 items-center gap-2 rounded-md border-2 px-2.5 py-2 max-sm:mb-0 max-sm:w-auto max-sm:min-w-0 text-left text-xs font-bold outline-none transition-[color,background-color,border-color,box-shadow,opacity,translate,scale,rotate] focus-visible:ring-3 focus-visible:ring-ring/60 tablet-land:mb-0 tablet-land:w-full fit:mb-0 fit:w-full",
                    !isSelected && "border-border bg-muted/30 opacity-70 hover:opacity-100",
                  )}
                >
                  <TeamDisc team={team} size={22} className="shrink-0" />
                  <span className={cn("min-w-0 flex-1 truncate", TEAM_NAME_CLASS)} style={teamNameGlowStyle(team.color)}>
                    {team.name}
                  </span>
                  {isSelected && (
                    <span
                      aria-hidden
                      className="flex size-4 shrink-0 animate-pop-in-fast items-center justify-center rounded-full text-[#fde6f6] shadow-press-xs shadow-black/25"
                      style={{ backgroundColor: team.color }}
                    >
                      <Check className="size-2.5" strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <Button type="button" size="lg" data-shortcut="next" onClick={handleNextRound} className="w-full shrink-0 tv:h-16 tv:text-lg">
            {tx("Következő kör")}
            <SkipForward className="size-5" />
          </Button>
        </div>
      )}
    </Card>
  );
}
