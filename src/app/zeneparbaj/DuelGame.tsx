"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import ClipPlayer from "@/components/ClipPlayer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { useShellFocus } from "@/components/shell/AppShell";
import { refreshNotifications } from "@/lib/useNotifications";
import { Swords } from "lucide-react";
import type { DuelTip, DuelView } from "@/lib/duelTypes";
import { messageOf, playerApi, RequestError } from "@/lib/playerClient";
import { describePosition } from "@/lib/timelinePosition";
import { playSound } from "@/lib/sounds";
import { useT } from "@/lib/i18n/client";

function loadDuel(id: string) {
  return playerApi<DuelView>("duels", undefined, new URLSearchParams({ id }));
}

function Tip({ player, tip }: { player: string; tip: DuelTip }) {
  const tx = useT();
  return <p className="text-sm"><strong>{player}</strong> · {tip.label} · {tip.correct ? tx("Helyes") : tx("Téves")}</p>;
}

export default function DuelGame({ id }: { id: string }) {
  const tx = useT();
  const [view, setView] = useState<DuelView>();
  const [guest, setGuest] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const result = view?.result;
  const challenge = view?.challenge;
  const game = view?.game;
  const latest = game?.rounds.at(-1);
  const timeline = game?.timeline.map(year => ({ year })) ?? [];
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

  async function run(body?: object) {
    setBusy(true);
    setError("");
    try {
      if (body) await playerApi("duels", { ...body, id });
      const next = await loadDuel(id);
      setView(next);
      const tip = body && "action" in body && body.action === "guess" ? next.game?.rounds.at(-1)?.mine : undefined;
      if (tip) playSound(tip.correct ? "success" : "error");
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
      {!result && <p className="text-sm">{tx("Helyes elhelyezésért {0} pont jár. A jól elhelyezett dal az idővonaladon marad.", { "0": game.scoring.correct })}</p>}
      {!result && game.audio && <>
        <h3 ref={heading} tabIndex={-1} className="text-lg font-black">{tx("{0}. dal / {1}", { "0": challenge.played + 1, "1": challenge.length })}</h3>
        {game.audio.src ? <ClipPlayer key={challenge.played} src={game.audio.src} canSwap={false} /> :
          <Button asChild className="w-fit"><a href={game.audio.spotify} target="_blank" rel="noopener noreferrer">{tx("Meghallgatom a Spotify-on")}</a></Button>}
        <p className="text-sm">{tx("Válaszd ki, hová kerül a dal az idővonalon.")}</p>
        <div role="group" aria-label={tx("Idővonal")} className="flex flex-wrap items-center gap-2 border-y-2 border-border py-3">
          {Array.from({ length: game.timeline.length + 1 }, (_, position) => (
            <Fragment key={position}>
              <Button variant="outline" className="min-h-11 whitespace-normal" disabled={busy}
                onClick={() => void run({ action: "guess", round: challenge.played, position })}>
                {describePosition(position, timeline, tx)}
              </Button>
              {game.timeline[position] !== undefined && <span className="rounded-lg bg-muted px-3 py-2 font-black">{game.timeline[position]}</span>}
            </Fragment>
          ))}
        </div>
      </>}
      {!result && !game.audio && <h3 ref={heading} tabIndex={-1} className="text-lg font-black">{tx("Minden dalra tippeltél")}</h3>}
      {!result && latest && <div role="status" className="grid gap-1 rounded-lg border-2 border-border p-3">
        <p className="font-bold">{latest.song.year} · {latest.song.artist} – {latest.song.title}</p>
        {latest.song.yearNote && <p className="text-sm">{tx(latest.song.yearNote)}</p>}
        <Tip player={tx("Előző tipped")} tip={latest.mine} />
        {latest.song.memory && <p className="text-sm">{latest.song.memory}</p>}
      </div>}
      {!result && !game.audio && <Button className="min-h-11 w-fit" disabled={busy} onClick={() => void run({ action: "submit" })}>{tx("Eredmény beküldése")}</Button>}
      {result && <>
        <h3 ref={heading} tabIndex={-1} className="text-xl font-black">{tx("Eredmény")}</h3>
        <p className="font-bold">{tx("Te · {0} / {1} pont", { "0": result.score, "1": result.length })}</p>
        {game.opponentResult ? <p className="font-bold">{tx("{0} · {1} / {2} pont", { "0": challenge.opponent, "1": game.opponentResult.score, "2": result.length })}</p>
          : <div className="flex flex-wrap items-center gap-3">
            <p>{tx("A másik játékos még nem küldte be az eredményét.")}</p>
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
