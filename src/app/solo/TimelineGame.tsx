"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { Eye, Flag, Radio, Shuffle, SkipForward, Sparkles, Trophy, type LucideIcon } from "lucide-react";
import ShareResultButton from "@/components/ShareResultButton";
import ClipPlayer from "@/components/ClipPlayer";
import SoloSpotify, { PauseAfter } from "./SoloSpotify";
import SoloAdminFix from "./SoloAdminFix";
import SongReportForm from "@/components/SongReportForm";
import RevealMemory from "@/components/RevealMemory";
import WarmupIntro from "@/components/onboarding/WarmupIntro";
import RoomBoard from "@/app/buliszoba/RoomBoard";
import TeamSummary from "@/app/end/components/TeamSummary";
import { PartyStats } from "@/components/stats/PartyStatsButton";
import SongCard from "@/app/game/components/gameplaytimeline/SongCard";
import { TeamDisc } from "@/components/Disc";
import Confetti from "@/components/game-fx/Confetti";
import FlipReveal from "@/components/game-fx/FlipReveal";
import WinFlash from "@/components/game-fx/WinFlash";
import Streak, { streakOf } from "@/components/game-fx/Streak";
import { MysteryCard, TimelineFrame } from "@/components/timeline/Board";
import Timeline from "@/components/timeline/Timeline";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { describeScore, sameDeck } from "@/lib/gameResults";
import { playerApi, messageOf, saveProgress } from "@/lib/playerClient";
import { profileLook } from "@/lib/playerLook";
import { loadSongs } from "@/lib/songLoader";
import gameReducer, { shuffleSongs, type GameState, type Team } from "@/lib/store/gameSlice";
import type { RoomView } from "@/lib/roomTypes";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { warmupDeck } from "@/lib/warmupDeck";
import { advanceSolo, correctSolo, guessSolo, skipSoloSong, startSolo, type SoloGame } from "@/lib/soloGame";
import { describePosition } from "@/lib/timelinePosition";
import { spotifyTrackId } from "@/lib/spotifyLinks";
import { haptic, useWakeLock } from "@/lib/device";
import { playSound } from "@/lib/sounds";
import { useNotifications } from "@/lib/useNotifications";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";

/** The same tile as in the main game's actions panel. */
function ActionTile({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-md border-2 border-border bg-card px-1 py-1.5 text-center text-[0.7rem] leading-tight font-black text-muted-foreground uppercase outline-none shadow-press-sm transition-[color,background-color,border-color,box-shadow,opacity,translate,scale,rotate] hover:border-primary/50 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/60 active:translate-y-[3px] active:shadow-none fit:min-h-14 fit:text-xs">
      <Icon className="size-4 shrink-0" />
      <span className="max-w-full wrap-anywhere">{label}</span>
    </button>
  );
}

/**
 * One player against the timeline, built from the party screens' parts: the same edge-to-edge
 * timeline and movable piece, the answer in the middle, the actions beside it.
 */
export default function TimelineGame({
  game, update, demo = false, reset,
}: {
  game: SoloGame;
  update: (game: SoloGame) => void;
  demo?: boolean;
  reset?: () => void;
}) {
  const tx = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const feedback = useRef<HTMLHeadingElement>(null);
  const roundHeading = useRef<HTMLHeadingElement>(null);
  const { profile } = useNotifications(!demo);
  const look = profile ? profileLook(profile) : { color: "var(--team-pink)" };
  const song = game.remaining[0];
  // Where the piece stands before the reveal; it belongs to this one song.
  const [placed, setPlaced] = useState<{ song: string; position: number } | null>(null);
  const position = placed && placed.song === song?.id ? placed.position : null;
  const lastGuess = game.guesses.at(-1);
  const points = game.guesses.filter(({ correct }) => correct).length;
  const streak = streakOf(game.guesses.map(({ correct }) => correct));
  const trackId = spotifyTrackId(song?.spotifyId);
  // The song of the round: after the guess it is the one just revealed, which keeps playing.
  const roundSong = game.finished ? null : game.revealed ? lastGuess?.song : song;
  const roundTrack = roundSong && !roundSong.audioSrc ? spotifyTrackId(roundSong.spotifyId) : null;
  const startedTrack = useRef<string | null>(null);
  // The timeline only keeps years; the songs placed on it are named from the guesses.
  const cards = game.timeline.map(entry => {
    const known = game.guesses.find(guess => guess.song.id === entry.id)?.song;
    return known
      ? { id: entry.id, year: entry.year, artist: known.artist, title: tx(known.title) }
      : { id: entry.id, year: entry.year, note: tx("Kezdőév") };
  });
  const name = demo ? tx("Bemelegítés") : profile?.name ?? tx("Szóló");
  const player = { id: "solo", name, ...look, cards, tokens: 0, timeline: [] } as unknown as Team;

  function moveTo(next: SoloGame, target: typeof feedback) {
    update(next);
    requestAnimationFrame(() => target.current?.focus());
  }

  function reveal() {
    if (position === null) return;
    const next = guessSolo(game, position);
    const outcome = next.guesses.at(-1)?.correct ? "success" : "error";
    haptic(outcome);
    playSound(outcome);
    setPlaced(null);
    moveTo(next, feedback);
  }

  const score = describeScore(points, game.guesses.length, tx);
  // Keep the screen awake for the whole round; release it on the result screen.
  useWakeLock(!game.finished);

  async function rematch() {
    setError("");
    setBusy(true);
    try {
      if (game.launch) {
        await saveProgress(game);
        moveTo(await playerApi<SoloGame>("decks", { action: "rematch", id: game.launch.id }), roundHeading);
      } else {
        const previous = [...game.guesses.map(guess => guess.song), ...game.remaining];
        const ids = game.deckIds ?? previous.map(song => song.id);
        const catalog = ids.every(id => warmupDeck.some(song => song.id === id)) ? warmupDeck : await loadSongs();
        const songs = sameDeck(ids, catalog);
        const anchors = game.anchors ?? game.timeline.filter(entry => entry.id.startsWith("anchor-")).map(entry => entry.year);
        moveTo(startSolo(demo ? songs : shuffleSongs(songs), anchors), roundHeading);
      }
    } catch (err) { setError(messageOf(err)); }
    finally { setBusy(false); }
  }

  // The finished game as the end screen's parts read it: one team, one round per guess.
  const snapshot = game.finished ? JSON.stringify([player, game.guesses.map(guess => [guess.song.year, guess.correct]), game.resultId]) : null;
  const store = useMemo(() => {
    if (!snapshot) return null;
    const [team, rounds, resultId] = JSON.parse(snapshot) as [Team, [number, boolean][], string | undefined];
    const hits = rounds.filter(([, correct]) => correct).length;
    const state: GameState = {
      ...gameReducer(undefined, { type: "solo/end" }), status: "finished", resultId, teams: [team], winnerIds: [],
      completedRounds: rounds.length, roundsByTeam: { [team.id]: rounds.length }, hitsByTeam: { [team.id]: hits },
      roundLog: rounds.map(([year, correct]) => ({ team: team.id, year, ...(correct ? { winner: team.id } : {}) })),
    };
    return configureStore({ reducer: { game: () => state } });
  }, [snapshot]);

  if (game.finished && store) {
    return (
      <Provider store={store}>
        {game.guesses.length > 0 && points * 2 >= game.guesses.length && <Confetti />}
        <TimelineFrame>
          <Timeline cards={cards} enlarge fan color={look.color} />
        </TimelineFrame>
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 fit:grid fit:max-w-none fit:grid-cols-[minmax(20rem,0.7fr)_minmax(0,1.3fr)] fit:items-start">
          <div className="flex min-w-0 flex-col gap-4">
            <Card variant="hero" className="items-center gap-4 rounded-xl border-primary px-4 py-5 text-center shadow-press-lg shadow-primary-deep animate-pop-in-slow">
              <TeamDisc team={player} size={64} />
              <h2 ref={feedback} tabIndex={-1} className="t-h1">{tx("Eredmény")}</h2>
              <p className="text-lg font-bold">{score}</p>
            </Card>
            {error && <p role="alert">{error}</p>}
            <div className="flex flex-wrap justify-center gap-3">
              {!!(game.deckIds?.length || game.guesses.length || game.remaining.length) &&
                <Button onClick={rematch} disabled={busy}>{tx("Visszavágó ugyanazzal a listával")}</Button>}
              <ShareResultButton scores={[{ name: demo ? tx("Bemelegítés") : tx("Szóló"), score }]} />
              {demo ? (
                <>
                  <Button asChild><Link href="/setup">{tx("Indítok egy csapatjátékot")}</Link></Button>
                  <Button asChild variant="outline"><Link href="/demo/pakli">{tx("Megnézem a mintalistát")}</Link></Button>
                </>
              ) : <Button variant="outline" onClick={reset}>{tx("Új szólójáték")}</Button>}
            </div>
            {game.guesses.length > 0 && <PartyStats remember={false} />}
          </div>
          <TeamSummary teams={[player]} places={{ solo: 1 }} />
        </div>
        {demo && <WarmupIntro />}
      </Provider>
    );
  }

  const revealed = game.revealed && lastGuess;
  if (!revealed && !song) return null;
  const board = {
    teams: [player], currentTeamId: "solo", teamId: "solo", host: false, cardPosition: position, tokens: [], solution: null,
  } as unknown as RoomView;

  return (
    <>
      {!demo && <PauseAfter trackId={roundTrack} />}
      {revealed ? (
        <TimelineFrame>
          <Timeline cards={cards} enlarge color={look.color} focus={lastGuess.correct ? `card-${lastGuess.song.id}` : null} />
        </TimelineFrame>
      ) : (
        <RoomBoard room={board} disabled={false} onMove={(_, at) => { haptic("tap"); setPlaced({ song: song.id, position: at }); }} onRemove={() => {}} />
      )}
      {position !== null && (
        <p role="status" className="mx-auto max-w-[90%] animate-pop-in-fast truncate rounded-full border-2 border-primary bg-popover px-3 py-0.5 text-xs font-bold shadow-press-xs shadow-primary-deep">
          {tx("A dal helye · {0}", { "0": describePosition(position, cards, tx) })}
        </p>
      )}

      <div className="flex min-w-0 flex-col gap-3 sm:grid sm:grid-cols-2 fit:grid-cols-[minmax(0,1fr)_minmax(18rem,1.15fr)_minmax(15rem,0.75fr)]">
        <Card className="gap-3 p-3 max-sm:order-2 sm:max-fit:col-span-2">
          <div className="flex items-center gap-3 rounded-md border-2 p-3" style={{ borderColor: look.color, boxShadow: `0 4px 0 0 color-mix(in oklch, ${look.color}, black 25%)` }}>
            <TeamDisc team={player} size={40} />
            <div className="min-w-0 flex-1">
              <p className={cn("truncate", TEAM_NAME_CLASS)} style={teamNameGlowStyle(look.color)}>{name}</p>
              <p className="text-xs font-bold text-muted-foreground">{tx("Pontszám · {0}", { "0": points })}</p>
            </div>
            <Streak count={streak} />
          </div>
        </Card>

        <Card data-reveal="" key={revealed ? `answer-${lastGuess.song.id}` : `question-${song.id}`}
          className={cn("min-w-0 items-center justify-center gap-3 p-4 text-center max-sm:order-1", revealed && !lastGuess.correct && "fx-shake fx-flash-bad")}>
          {revealed ? (
            <>
              {lastGuess.correct && <><Confetti color={look.color} /><WinFlash color={look.color} /></>}
              <span className="flex items-center gap-1.5 text-xs font-black tracking-wide text-accent uppercase">
                <Sparkles className="size-4" />{tx("Megfejtés")}
              </span>
              <FlipReveal key={lastGuess.song.id}><SongCard song={{ ...lastGuess.song, title: tx(lastGuess.song.title) }} /></FlipReveal>
              <h2 ref={feedback} tabIndex={-1} className={cn("text-2xl font-black outline-none", lastGuess.correct ? "text-primary" : "text-destructive")}>
                {lastGuess.correct ? tx("Eltaláltad!") : tx("Másik helyre kerül")}
              </h2>
              <div aria-live="polite" className="space-y-2">
                {lastGuess.song.album && <p className="text-xs font-bold wrap-anywhere">{tx("Album · {0}", { "0": lastGuess.song.album })}</p>}
                {lastGuess.song.yearNote && <p className="text-sm">{tx("{0} · szintetizált részlet", { "0": tx(lastGuess.song.yearNote) })}</p>}
                {lastGuess.song.context && <p className="text-sm">{lastGuess.song.context}</p>}
                {game.launch && <RevealMemory id={game.launch.id} song={lastGuess.song.id} key={`memory-${lastGuess.song.id}`} />}
              </div>
              {lastGuess.song.audioSrc
                ? <ClipPlayer key={`after-${lastGuess.song.id}`} src={lastGuess.song.audioSrc} canSwap={false} />
                : !demo && roundTrack && <SoloSpotify key={roundTrack} trackId={roundTrack} startedRef={startedTrack} />}
              {!demo && !lastGuess.song.audioSrc && !lastGuess.song.id.startsWith("spotify:") &&
                <SoloAdminFix key={`fix-${lastGuess.song.id}`} song={lastGuess.song} onFixed={fixed => update(correctSolo(game, fixed))} />}
              {!lastGuess.song.audioSrc && <SongReportForm key={`report-${lastGuess.song.id}`} song={lastGuess.song} />}
            </>
          ) : (
            <>
              <h2 ref={roundHeading} tabIndex={-1} className="text-2xl font-black outline-none">
                {demo ? tx("{0}. dal a 3-ból", { "0": 4 - game.remaining.length }) : tx("{0}. tipp", { "0": game.guesses.length + 1 })}
              </h2>
              {song.audioSrc ? (
                <ClipPlayer key={song.id} src={song.audioSrc} />
              ) : trackId && (demo
                ? <Button asChild><a href={`https://open.spotify.com/track/${trackId}`} target="_blank" rel="noopener noreferrer">{tx("Meghallgatom a Spotify-on")}</a></Button>
                : <SoloSpotify key={trackId} trackId={trackId} startedRef={startedTrack} />
              )}
              <div className="max-sm:hidden fit:[@media(max-height:50rem)]:hidden"><MysteryCard /></div>
            </>
          )}
        </Card>

        <Card className="min-w-0 justify-center gap-2 p-2 max-sm:order-3 fit:gap-3 fit:p-3">
          <h2 className="hidden items-center gap-2 px-1 text-xs font-black tracking-wide text-foreground uppercase fit:flex">
            {revealed ? <Trophy className="size-4 text-secondary" /> : <Radio className="size-4 text-primary" />}
            {tx("Kör műveletei")}
          </h2>
          {revealed ? (
            <>
              <Button size="lg" className="w-full" onClick={() => moveTo(advanceSolo(game), game.remaining.length ? roundHeading : feedback)}>
                {game.remaining.length ? tx("Következő dal") : tx("Eredmény")}<SkipForward className="size-5" />
              </Button>
              {!demo && game.remaining.length > 0 && <ActionTile icon={Flag} label={tx("Befejezem")} onClick={() => moveTo(advanceSolo(game, true), feedback)} />}
            </>
          ) : (
            <>
              <Button size="lg" className="w-full" disabled={position === null} onClick={reveal}>
                <Eye className="size-5" />{tx("Megfejtés felfedése")}
              </Button>
              <div className={cn("grid gap-2", demo ? "grid-cols-1" : "grid-cols-2")}>
                <ActionTile icon={Shuffle} label={demo ? tx("Dal kihagyása") : tx("Dalcsere")} onClick={() => {
                  const next = skipSoloSong(game);
                  moveTo(next, next.finished ? feedback : roundHeading);
                }} />
                {!demo && <ActionTile icon={Flag} label={tx("Befejezem")} onClick={() => moveTo(advanceSolo(game, true), feedback)} />}
              </div>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
