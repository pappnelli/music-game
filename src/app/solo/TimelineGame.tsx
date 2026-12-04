"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import ShareResultButton from "@/components/ShareResultButton";
import ClipPlayer from "@/components/ClipPlayer";
import SongReportForm from "@/components/SongReportForm";
import RevealMemory from "@/components/RevealMemory";
import WarmupIntro from "@/components/onboarding/WarmupIntro";
import SongCard from "@/app/game/components/gameplaytimeline/SongCard";
import Confetti from "@/components/game-fx/Confetti";
import FlipReveal from "@/components/game-fx/FlipReveal";
import Streak, { streakOf } from "@/components/game-fx/Streak";
import { MysteryCard, TimelineFrame } from "@/components/timeline/Board";
import GuessSlot from "@/components/timeline/GuessSlot";
import Timeline from "@/components/timeline/Timeline";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/stat-tile";
import { describeScore, sameDeck } from "@/lib/gameResults";
import { playerApi, messageOf, saveProgress } from "@/lib/playerClient";
import { loadSongs } from "@/lib/songLoader";
import { shuffleSongs } from "@/lib/store/gameSlice";
import { warmupDeck } from "@/lib/warmupDeck";
import { advanceSolo, guessSolo, skipSoloSong, startSolo, type SoloGame } from "@/lib/soloGame";
import { describePosition } from "@/lib/timelinePosition";
import { haptic, useWakeLock } from "@/lib/device";
import { playSound } from "@/lib/sounds";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";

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
  const song = game.remaining[0];
  const lastGuess = game.guesses.at(-1);
  const points = game.guesses.filter(({ correct }) => correct).length;
  const streak = streakOf(game.guesses.map(({ correct }) => correct));
  const trackId = song?.spotifyId?.match(/^(?:https:\/\/open\.spotify\.com\/track\/)?([a-zA-Z0-9]{22})(?:\?.*)?$/)?.[1];
  // The timeline only keeps years; the songs placed on it are named from the guesses.
  const cards = game.timeline.map(entry => {
    const placed = game.guesses.find(guess => guess.song.id === entry.id)?.song;
    return placed
      ? { id: entry.id, year: entry.year, artist: placed.artist, title: tx(placed.title) }
      : { id: entry.id, year: entry.year, note: tx("Kezdőév") };
  });

  function moveTo(next: SoloGame, target: typeof feedback) {
    update(next);
    requestAnimationFrame(() => target.current?.focus());
  }

  function guess(position: number) {
    const next = guessSolo(game, position);
    const outcome = next.guesses.at(-1)?.correct ? "success" : "error";
    haptic(outcome);
    playSound(outcome);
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

  if (game.finished) {
    return (
      <>
        {game.guesses.length > 0 && points * 2 >= game.guesses.length && <Confetti />}
        <TimelineFrame>
          <Timeline cards={cards} enlarge fan />
        </TimelineFrame>
        <Card className="gap-4 p-5 animate-item-in">
          <h2 ref={feedback} tabIndex={-1} className="text-2xl font-black">{tx("Eredmény")}</h2>
          <p className="text-lg font-bold">{score}</p>
          {game.guesses.length > 0 && <Progress value={points} max={game.guesses.length} label={tx("Találati arány")} />}
          {game.guesses.length > 0 && (
            <ol className="grid gap-1.5 text-sm fit:max-h-[28dvh] fit:overflow-y-auto fit:pr-1">
              {game.guesses.map(({ song, correct }, index) => (
                <li key={song.id} className={cn("animate-item-in rounded-sm border-2 px-3 py-1.5", correct ? "border-primary/60 bg-primary/10" : "border-border")}
                  style={{ animationDelay: `${index * 60}ms` }}>
                  {song.year} · {song.artist} – {tx(song.title)} · {correct ? tx("Helyes") : tx("Téves")}
                </li>
              ))}
            </ol>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="flex flex-wrap gap-3">
            {!!(game.deckIds?.length || game.guesses.length || game.remaining.length) &&
              <Button onClick={rematch} disabled={busy}>{tx("Visszavágó ugyanazzal a listával")}</Button>}
            <ShareResultButton scores={[{ name: demo ? tx("Bemelegítés") : tx("Szóló"), score }]} />
            {demo ? (
              <>
                <Button asChild><Link href="/setup">{tx("Indítok egy csapatjátékot")}</Link></Button>
                <Button asChild variant="outline"><Link href="/demo/pakli">{tx("Megnézem a mintalistát")}</Link></Button>
              </>
            ) : <Button onClick={reset}>{tx("Új szólójáték")}</Button>}
          </div>
        </Card>
        {demo && <WarmupIntro />}
      </>
    );
  }

  const revealed = game.revealed && lastGuess;
  if (!revealed && !song) return null;

  return (
    <>
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold text-muted-foreground">{tx("Pontszám · {0}", { "0": points })}</p>
        <Streak count={streak} />
      </div>

      <TimelineFrame>
        <Timeline cards={cards} enlarge={!!revealed} label={revealed ? undefined : tx("Idővonal")}
          focus={revealed && lastGuess.correct ? `card-${lastGuess.song.id}` : null}
          slot={revealed ? undefined : index => (
            <GuessSlot key={`slot-${index}`} index={index} label={describePosition(index, game.timeline, tx)} onClick={() => guess(index)} />
          )} />
      </TimelineFrame>

      {revealed ? (
        <Card key="answer" className={cn("gap-4 p-4 sm:grid sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] sm:items-center sm:p-5 [@media(max-height:50rem)]:lg:p-4", !lastGuess.correct && "fx-shake fx-flash-bad")}>
          {lastGuess.correct && <Confetti />}
          <div className="flex justify-center">
            <FlipReveal key={lastGuess.song.id}><SongCard song={{ ...lastGuess.song, title: tx(lastGuess.song.title) }} /></FlipReveal>
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <h2 ref={feedback} tabIndex={-1} className={cn("text-2xl font-black", lastGuess.correct ? "text-primary" : "text-destructive")}>
              {lastGuess.correct ? tx("Eltaláltad!") : tx("Másik helyre kerül")}
            </h2>
            <div aria-live="polite" className="space-y-2">
              <p className="font-bold">{lastGuess.song.year} · {lastGuess.song.artist} – {tx(lastGuess.song.title)}</p>
              {lastGuess.song.album && <p className="text-sm">{tx("Album · {0}", { "0": lastGuess.song.album })}</p>}
              {lastGuess.song.yearNote && <p className="text-sm">{tx("{0} · szintetizált részlet", { "0": tx(lastGuess.song.yearNote) })}</p>}
              {lastGuess.song.context && <p className="text-sm">{lastGuess.song.context}</p>}
              {game.launch && <RevealMemory id={game.launch.id} song={lastGuess.song.id} key={`memory-${lastGuess.song.id}`} />}
            </div>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" onClick={() => moveTo(advanceSolo(game), game.remaining.length ? roundHeading : feedback)}>
                {game.remaining.length ? tx("Következő dal") : tx("Eredmény")}
              </Button>
              {!demo && game.remaining.length > 0 && (
                <Button variant="outline" onClick={() => moveTo(advanceSolo(game, true), feedback)}>{tx("Befejezem")}</Button>
              )}
              {!lastGuess.song.audioSrc && <SongReportForm key={`report-${lastGuess.song.id}`} song={lastGuess.song} />}
            </div>
          </div>
        </Card>
      ) : song && (
        <Card key={`question-${song.id}`} className="gap-4 p-4 sm:grid sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] sm:items-center sm:p-5 [@media(max-height:50rem)]:lg:p-4">
          <MysteryCard />
          <div className="flex min-w-0 flex-col gap-3">
            <h2 ref={roundHeading} tabIndex={-1} className="text-2xl font-black">
              {demo ? tx("{0}. dal a 3-ból", { "0": 4 - game.remaining.length }) : tx("{0}. tipp", { "0": game.guesses.length + 1 })}
            </h2>
            <p className="text-sm font-semibold">{tx("Koppints arra a helyre, ahová a dal szerinted időrendben kerül.")}</p>
            <div className="flex flex-wrap items-start gap-3">
              {song.audioSrc ? (
                <ClipPlayer key={song.id} src={song.audioSrc} />
              ) : trackId && (
                <Button asChild><a href={`https://open.spotify.com/track/${trackId}`} target="_blank" rel="noopener noreferrer">{tx("Meghallgatom a Spotify-on")}</a></Button>
              )}
              <Button variant="outline" onClick={() => {
                const next = skipSoloSong(game);
                moveTo(next, next.finished ? feedback : roundHeading);
              }}>{demo ? tx("Dal kihagyása") : tx("Dalcsere")}</Button>
              {!demo && <Button variant="ghost" onClick={() => moveTo(advanceSolo(game, true), feedback)}>{tx("Befejezem")}</Button>}
            </div>
          </div>
        </Card>
      )}
    </>
  );
}
