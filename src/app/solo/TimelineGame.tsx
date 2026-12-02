"use client";

import { Fragment, useRef, useState } from "react";
import Link from "next/link";
import ShareResultButton from "@/components/ShareResultButton";
import ClipPlayer from "@/components/ClipPlayer";
import SongReportForm from "@/components/SongReportForm";
import RevealMemory from "@/components/RevealMemory";
import WarmupIntro from "@/components/onboarding/WarmupIntro";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { describeScore, sameDeck } from "@/lib/gameResults";
import { playerApi, messageOf, saveProgress } from "@/lib/playerClient";
import { loadSongs } from "@/lib/songLoader";
import { shuffleSongs } from "@/lib/store/gameSlice";
import { warmupDeck } from "@/lib/warmupDeck";
import { advanceSolo, guessSolo, skipSoloSong, startSolo, type SoloGame } from "@/lib/soloGame";
import { describePosition } from "@/lib/timelinePosition";
import { haptic, useWakeLock } from "@/lib/device";
import { playSound } from "@/lib/sounds";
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
  const trackId = song?.spotifyId?.match(/^(?:https:\/\/open\.spotify\.com\/track\/)?([a-zA-Z0-9]{22})(?:\?.*)?$/)?.[1];

  function moveTo(next: SoloGame, target: typeof feedback) {
    update(next);
    requestAnimationFrame(() => target.current?.focus());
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
      <Card className="gap-4 p-5">
        <h2 ref={feedback} tabIndex={-1} className="text-2xl font-black">{tx("Eredmény")}</h2>
        <p className="font-bold">{score}</p>
        {game.guesses.length > 0 && (
          <ol className="space-y-2 text-sm">
            {game.guesses.map(({ song, correct }) => (
              <li key={song.id}>{song.year} · {song.artist} – {tx(song.title)} · {correct ? tx("Helyes") : tx("Téves")}</li>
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

  return (
    <Card className="gap-4 p-4 sm:p-5">
      <p className="text-sm font-bold text-muted-foreground">{tx("Pontszám · {0}", { "0": points })}</p>
      {game.revealed && lastGuess ? (
        <>
          <h2 ref={feedback} tabIndex={-1} className="text-xl font-black">
            {lastGuess.correct ? tx("Eltaláltad!") : tx("Másik helyre kerül")}
          </h2>
          <div aria-live="polite" className="space-y-2">
            <p className="font-bold">{lastGuess.song.year} · {lastGuess.song.artist} – {tx(lastGuess.song.title)}</p>
            {lastGuess.song.album && <p className="text-sm">{tx("Album · {0}", { "0": lastGuess.song.album })}</p>}
            {lastGuess.song.yearNote && <p className="text-sm">{tx("{0} · szintetizált részlet", { "0": tx(lastGuess.song.yearNote) })}</p>}
            {lastGuess.song.context && <p className="text-sm">{lastGuess.song.context}</p>}
            {game.launch && <RevealMemory key={lastGuess.song.id} id={game.launch.id} song={lastGuess.song.id} />}
          </div>
          <div className="flex flex-wrap gap-3">
            {!lastGuess.song.audioSrc && <SongReportForm key={lastGuess.song.id} song={lastGuess.song} />}
            <Button onClick={() => moveTo(advanceSolo(game), game.remaining.length ? roundHeading : feedback)}>
              {game.remaining.length ? tx("Következő dal") : tx("Eredmény")}
            </Button>
            {!demo && game.remaining.length > 0 && (
              <Button variant="outline" onClick={() => moveTo(advanceSolo(game, true), feedback)}>{tx("Befejezem")}</Button>
            )}
          </div>
        </>
      ) : song && (
        <>
          <h2 ref={roundHeading} tabIndex={-1} className="text-xl font-black">
            {demo ? tx("{0}. dal a 3-ból", { "0": 4 - game.remaining.length }) : `${game.guesses.length + 1}. tipp`}
          </h2>
          <div className="flex flex-wrap gap-3">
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
          <p className="text-sm font-semibold">{tx("Koppints arra a helyre, ahová a dal szerinted időrendben kerül.")}</p>
          <div role="group" aria-label={tx("Idővonal")} className="flex flex-wrap items-center gap-2 border-y-2 border-border py-3">
            {Array.from({ length: game.timeline.length + 1 }, (_, index) => (
              <Fragment key={game.timeline[index]?.id ?? "last-slot"}>
                <Button
                  variant="outline"
                  className="min-h-11 whitespace-normal"
                  onClick={() => {
                    const next = guessSolo(game, index);
                    const outcome = next.guesses.at(-1)?.correct ? "success" : "error";
                    haptic(outcome);
                    playSound(outcome);
                    moveTo(next, feedback);
                  }}
                >
                  {describePosition(index, game.timeline, tx)}
                </Button>
                {game.timeline[index] && <span className="rounded-lg bg-muted px-3 py-2 font-black">{game.timeline[index].year}</span>}
              </Fragment>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}
