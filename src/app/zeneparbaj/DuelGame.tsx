"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ClipPlayer from "@/components/ClipPlayer";
import SongReportForm from "@/components/SongReportForm";
import SoloSpotify, { PauseAfter } from "@/app/solo/SoloSpotify";
import { spotifyTrackId } from "@/lib/spotifyLinks";
import Confetti from "@/components/game-fx/Confetti";
import FlipReveal from "@/components/game-fx/FlipReveal";
import Streak, { streakOf } from "@/components/game-fx/Streak";
import SongCard from "@/app/game/components/gameplaytimeline/SongCard";
import { MysteryCard, TimelineFrame } from "@/components/timeline/Board";
import WinFlash from "@/components/game-fx/WinFlash";
import RoomBoard from "@/app/buliszoba/RoomBoard";
import { profileLook } from "@/lib/playerLook";
import type { RoomView } from "@/lib/roomTypes";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { useShellFocus } from "@/components/shell/AppShell";
import { refreshNotifications, useNotifications } from "@/lib/useNotifications";
import { Eye, RotateCcw, Swords } from "lucide-react";
import type { DuelRound, DuelTip, DuelView } from "@/lib/duelTypes";
import { messageOf, playerApi, RequestError } from "@/lib/playerClient";
import { describePosition } from "@/lib/timelinePosition";
import { playSound } from "@/lib/sounds";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";

function loadDuel(id: string) {
  return playerApi<DuelView>("duels", undefined, new URLSearchParams({ id }));
}

function Tip({ player, tip }: { player: string; tip: DuelTip }) {
  const tx = useT();
  return <p className="text-sm"><strong>{player}</strong> · {tip.label} · {tip.correct ? tx("Helyes") : tx("Téves")}</p>;
}

function Report({ song }: { song: DuelRound["song"] }) {
  // Only a recording of the catalogue can be reported.
  if (song.clip || song.id.startsWith("spotify:")) return null;
  return <SongReportForm song={{ id: song.id, title: song.title, artist: song.artist, year: song.year, spotifyId: song.spotifyId, genres: [] }} />;
}

export default function DuelGame({ id }: { id: string }) {
  const tx = useT();
  const router = useRouter();
  const startedTrack = useRef<string | null>(null);
  const [view, setView] = useState<DuelView>();
  const [guest, setGuest] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  /** Set by a guess made now, so that reopening a duel does not celebrate again. */
  const [guessed, setGuessed] = useState(false);
  // Where the piece stands before it is sent; it belongs to this one song.
  const [placed, setPlaced] = useState<{ round: number; position: number } | null>(null);
  const { profile } = useNotifications();
  const look = profile ? profileLook(profile) : { color: "var(--team-pink)" };
  const heading = useRef<HTMLHeadingElement>(null);
  const result = view?.result;
  const challenge = view?.challenge;
  const game = view?.game;
  const latest = game?.rounds.at(-1);
  const track = !result && !game?.audio?.src ? spotifyTrackId(game?.audio?.spotify) : null;
  // The server keeps years only; the songs already placed are named from the finished rounds.
  const unnamed = [...(game?.rounds ?? [])].filter(round => round.mine.correct);
  const cards = (game?.timeline ?? []).map((year, index) => {
    const found = unnamed.findIndex(round => round.song.year === year);
    const song = found < 0 ? undefined : unnamed.splice(found, 1)[0].song;
    return song ? { id: `${year}-${index}`, year, artist: song.artist, title: song.title }
      : { id: `${year}-${index}`, year, note: tx("Kezdőév") };
  });
  const position = placed && placed.round === challenge?.played ? placed.position : null;
  const board = {
    teams: [{ id: "me", name: profile?.name ?? tx("Te"), ...look, cards, tokens: 0, timeline: [] }],
    currentTeamId: "me", teamId: "me", host: false, cardPosition: position, tokens: [], solution: null,
  } as unknown as RoomView;
  const streak = streakOf((game?.rounds ?? []).map(round => round.mine.correct));
  // Hide the navigation chrome while tips are still being placed.
  useShellFocus(!!game && !result);

  useEffect(() => {
    let active = true;
    void loadDuel(id).then(data => { if (active) setView(data); }).catch(e => {
      if (!active) return;
      if (e instanceof RequestError && e.status === 401) setGuest(true);
      else setError(messageOf(e));
    });
    return () => { active = false; };
  }, [id]);

  async function rematch() {
    setBusy(true);
    setError("");
    try {
      const next = await playerApi<{ id: string }>("duels", { action: "rematch", id });
      void refreshNotifications();
      router.push("/zeneparbaj?id=" + next.id);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  async function run(body?: object) {
    setBusy(true);
    setError("");
    try {
      if (body) await playerApi("duels", { ...body, id });
      const next = await loadDuel(id);
      setView(next);
      const tip = body && "action" in body && body.action === "guess" ? next.game?.rounds.at(-1)?.mine : undefined;
      if (tip) {
        playSound(tip.correct ? "success" : "error");
        setGuessed(true);
      }
      if (body) void refreshNotifications();
      if (body) requestAnimationFrame(() => heading.current?.focus());
    } catch (e) {
      if (e instanceof RequestError && [401, 404].includes(e.status)) setView(undefined);
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <PauseAfter trackId={track} />
    {guest && <EmptyState icon={Swords} title={tx("Egy kihívás vár rád")} description={tx("A kihívás megnyitásához lépj be a játékprofilodba.")}
      action={<Button asChild><Link href="/profil">{tx("Belépés a játékprofilba")}</Link></Button>} />}
    {error && <p role="alert">{error}</p>}
    {!guest && !view && (error ? <Button className="w-fit" disabled={busy} onClick={() => void run()}>{tx("Újrapróbálás")}</Button>
      : <SkeletonCard label={tx("Párbaj betöltése…")} />)}
    {challenge && game && <Card className="gap-4 p-4 sm:p-5">
      <div>
        <h2 className="text-xl font-black wrap-anywhere">{challenge.name}</h2>
        <p className="text-sm text-muted-foreground">{tx("{0} · {1}. listaverzió · {2} dal", { "0": challenge.opponent, "1": game.version, "2": challenge.length })}</p>
      </div>
      {/* A low laptop or TV screen needs the height for the board. */}
      {!result && <p className="text-sm [@media(max-height:50rem)]:lg:hidden">{tx("Helyes elhelyezésért {0} pont jár. A jól elhelyezett dal az idővonaladon marad.", { "0": game.scoring.correct })}</p>}
      {!result && game.audio && <>
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
          <h3 ref={heading} tabIndex={-1} className="text-lg font-black">{tx("{0}. dal / {1}", { "0": challenge.played + 1, "1": challenge.length })}</h3>
          <Streak count={streak} />
        </div>
        <RoomBoard room={board} disabled={busy} onMove={(_, at) => setPlaced({ round: challenge.played, position: at })} onRemove={() => {}} />
        {position !== null && <p role="status" className="mx-auto max-w-[90%] animate-pop-in-fast truncate rounded-full border-2 border-primary bg-popover px-3 py-0.5 text-xs font-bold shadow-press-xs shadow-primary-deep">
          {tx("A dal helye · {0}", { "0": describePosition(position, cards, tx) })}
        </p>}
        <div className="grid gap-4 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:items-center [@media(max-height:50rem)]:lg:grid-cols-[minmax(0,9rem)_minmax(0,1fr)]">
          <MysteryCard key={challenge.played} />
          <div className="flex min-w-0 flex-col items-start gap-3">
            <p className="text-sm font-semibold">{tx("Válaszd ki, hová kerül a dal az idővonalon.")}</p>
            {game.audio.src ? <ClipPlayer key={challenge.played} src={game.audio.src} canSwap={false} />
              : track && <SoloSpotify key={track} trackId={track} startedRef={startedTrack} returnTo={"/zeneparbaj?id=" + id} canSwap={false} />}
            <Button size="lg" disabled={busy || position === null}
              onClick={() => { if (position !== null) void run({ action: "guess", round: challenge.played, position }); }}>
              <Eye className="size-5" aria-hidden />{tx("Megfejtés felfedése")}
            </Button>
          </div>
        </div>
      </>}
      {!result && !game.audio && <h3 ref={heading} tabIndex={-1} className="text-lg font-black">{tx("Minden dalra tippeltél")}</h3>}
      {!result && latest && <div key={game.rounds.length} role="status"
        className={cn("grid gap-3 rounded-lg border-2 p-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:items-center",
          latest.mine.correct ? "border-primary/60" : "border-border", guessed && !latest.mine.correct && "fx-shake fx-flash-bad")}>
        {guessed && latest.mine.correct && <><Confetti color={look.color} /><WinFlash color={look.color} /></>}
        <div className="flex justify-center"><FlipReveal><SongCard song={{ id: "latest", genres: [], year: latest.song.year, artist: latest.song.artist, title: latest.song.title, popularity: latest.song.popularity }} /></FlipReveal></div>
        <div className="grid min-w-0 gap-1">
          <p className="font-bold">{latest.song.year} · {latest.song.artist} – {latest.song.title}</p>
          {latest.song.yearNote && <p className="text-sm">{tx(latest.song.yearNote)}</p>}
          <Tip player={tx("Előző tipped")} tip={latest.mine} />
          {latest.song.memory && <p className="text-sm">{latest.song.memory}</p>}
          <div><Report key={latest.song.id} song={latest.song} /></div>
        </div>
      </div>}
      {!result && !game.audio && <Button className="min-h-11 w-fit" disabled={busy} onClick={() => void run({ action: "submit" })}>{tx("Eredmény beküldése")}</Button>}
      {result && <>
        <h3 ref={heading} tabIndex={-1} className="text-xl font-black">{tx("Eredmény")}</h3>
        <p className="font-bold">{tx("Te · {0} / {1} pont", { "0": result.score, "1": result.length })}</p>
        {game.opponentResult ? <>
          <p className="font-bold">{tx("{0} · {1} / {2} pont", { "0": challenge.opponent, "1": game.opponentResult.score, "2": result.length })}</p>
          <Button className="w-fit" disabled={busy} onClick={() => void rematch()}><RotateCcw aria-hidden />{tx("Visszavágó ugyanazokkal a dalokkal")}</Button>
        </> : <div className="flex flex-wrap items-center gap-3">
            <p>{tx("A másik játékos még nem küldte be az eredményét.")}</p>
            <p className="text-sm text-muted-foreground">{tx("Visszavágót akkor kérhettek, ha mindketten befejeztétek a párbajt.")}</p>
            <Button disabled={busy} variant="outline" onClick={() => void run()}>{tx("Eredmény frissítése")}</Button>
          </div>}
      </>}
    </Card>}
    {result && game && (
      <Card className="gap-3 p-5">
        <h2 className="text-sm font-black uppercase tracking-wide">{game.opponentResult ? tx("Tippek dalonként") : tx("Saját tippjeim")}</h2>
        <ol className="grid gap-2">
          {game.rounds.map(({ song, mine, theirs }, index) => <li key={index} className="grid gap-1 rounded-lg border-2 border-border p-3">
            <p className="font-bold">{song.year} · {song.artist} – {song.title}</p>
            {song.yearNote && <p className="text-sm">{tx(song.yearNote)}</p>}
            <Tip player="Te" tip={mine} />
            {theirs && challenge && <Tip player={challenge.opponent} tip={theirs} />}
            {song.memory && <p className="text-sm">{song.memory}</p>}
            <div><Report song={song} /></div>
          </li>)}
        </ol>
      </Card>
    )}
    {result && !game && <Card className="gap-3 p-5">
      <h2 className="text-xl font-black">{tx("Korábbi eredmény")}</h2>
      <p className="font-bold">{tx("{0} / {1} pont", { "0": result.score, "1": result.length })}</p>
      <p>{tx("A kihívás részletei már nem érhetők el.")}</p>
    </Card>}
  </>;
}
