"use client";

import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import StopList from "@/components/buzzer/StopList";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import StopPanel, { useNow, type StopPlayer } from "@/components/buzzer/StopPanel";
import { STOP_MS, newBuzzer, settle, waitFor } from "@/lib/buzzer";
import { useT } from "@/lib/i18n/client";
import { musicSounding, setMusicHold } from "@/lib/musicHold";
import { stopPlayer } from "@/lib/partyStats";
import { buzz } from "@/lib/store/gameSlice";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { haptic } from "@/lib/device";
import { useDisplayPrefs } from "./displayPrefs";

/** The stop buttons of a shared-screen party, and after the reveal the question who named the song. */
export default function GameBuzzer() {
  const tx = useT();
  const dispatch = useAppDispatch();
  const { buzzer: enabled, stopAnswers } = useDisplayPrefs();
  const { status, teams, currentSong, showSolution, buzzer: stored } = useAppSelector(state => state.game);
  const songId = currentSong?.id;
  const buzzer = stored && stored.song === songId ? stored : null;
  const open = enabled && status === "playing" && !!songId && !showSolution;

  const now = useNow(open);
  const live = buzzer && open ? settle(buzzer, now) : buzzer;
  const stopped = open && !!live?.current;

  useEffect(() => {
    setMusicHold(stopped);
    return () => setMusicHold(false);
  }, [stopped]);

  // What ran out is written down, so that a reload finds the same round.
  const until = buzzer?.current?.until;
  useEffect(() => {
    if (!open || until === undefined) return;
    const timer = setTimeout(() => dispatch(buzz({ do: "tick", now: Date.now() })), Math.max(0, until - Date.now()) + 20);
    return () => clearTimeout(timer);
  }, [open, until, dispatch]);

  const unfinished = showSolution && !!buzzer && (!!buzzer.current || buzzer.queue.length > 0);
  useEffect(() => {
    if (unfinished) dispatch(buzz({ do: "close", now: Date.now() }));
  }, [unfinished, dispatch]);

  // The cooldown only runs while the music does, so this device says whether it plays.
  const [manual, setManual] = useState(false);
  const counted = buzzer?.playing ?? true;
  useEffect(() => {
    if (!open || stopped) return;
    let live = true;
    const check = async () => {
      const sounding = await musicSounding();
      if (!live) return;
      setManual(sounding === null);
      // A scan code plays on a device this page knows nothing about: the clock just runs.
      const playing = sounding ?? true;
      if (playing !== counted) dispatch(buzz({ do: "playing", on: playing, now: Date.now() }));
    };
    void check();
    const timer = setInterval(() => void check(), 500);
    return () => { live = false; clearInterval(timer); };
  }, [open, stopped, counted, songId, dispatch]);

  if (!enabled || status !== "playing" || !songId || teams.length < 2) return null;

  const players: StopPlayer[] = teams.flatMap(team => team.members?.length
    ? team.members.map(member => ({ id: stopPlayer(team.id, member), name: `${member} · ${team.name}`, color: team.color, icon: team.icon }))
    : [{ id: team.id, name: team.name, color: team.color, icon: team.icon }]);

  if (showSolution) {
    const stopped = (buzzer?.tried ?? []).flatMap(id => players.filter(player => player.id === id));
    return <StopList players={stopped} typed={stopAnswers === "text"} guesses={buzzer?.guesses} />;
  }

  const state = live ?? newBuzzer(now);
  const answering = state.current?.player;
  return (<>
    {answering && stopAnswers === "text" && (
      <form key={answering} data-testid="stop-guess" className="mx-auto grid w-full max-w-md shrink-0 animate-pop-in-fast gap-2 pb-1 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        onSubmit={event => { event.preventDefault(); dispatch(buzz({ do: "done", player: answering, now: Date.now() })); }}>
        {(["artist", "title"] as const).map(field => (
          <Field key={field} label={field === "artist" ? tx("Előadó") : tx("Cím")}>
            <Input autoFocus={field === "artist"} maxLength={200} autoComplete="off" autoCorrect="off" spellCheck={false}
              value={buzzer?.guesses?.[answering]?.[field] ?? ""}
              onChange={event => dispatch(buzz({ do: "guess", player: answering, now: Date.now(),
                guess: { title: "", artist: "", ...buzzer?.guesses?.[answering], [field]: event.target.value } }))} />
          </Field>
        ))}
        <Button type="submit"><Send aria-hidden />{tx("Kész")}</Button>
      </form>
    )}
    <StopPanel players={players} buttons={players} manual={manual} total={buzzer?.ms ?? STOP_MS}
      current={state.current && { id: state.current.player, left: state.current.until - now }}
      queue={state.queue}
      waitFor={id => waitFor(state, id)}
      onStop={id => { haptic("tap"); dispatch(buzz({ do: "stop", player: id, now: Date.now(), ...(stopAnswers === "text" ? { ms: 30_000 } : {}) })); }}
      onDone={id => dispatch(buzz({ do: "done", player: id, now: Date.now() }))} />
  </>);
}
