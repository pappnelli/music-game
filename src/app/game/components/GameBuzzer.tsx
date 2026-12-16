"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import StopPanel, { useNow, type StopPlayer } from "@/components/buzzer/StopPanel";
import { TeamDisc } from "@/components/Disc";
import { lastAttempts, newBuzzer, settle, waitFor } from "@/lib/buzzer";
import { useT } from "@/lib/i18n/client";
import { musicSounding, setMusicHold } from "@/lib/musicHold";
import { stopPlayer } from "@/lib/partyStats";
import { buzz } from "@/lib/store/gameSlice";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { haptic } from "@/lib/device";
import { cn } from "@/lib/utils";
import { useDisplayPrefs } from "./displayPrefs";

/** The stop buttons of a shared-screen party, and after the reveal the question who named the song. */
export default function GameBuzzer() {
  const tx = useT();
  const dispatch = useAppDispatch();
  const { buzzer: enabled } = useDisplayPrefs();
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
    ? team.members.map(member => ({ id: stopPlayer(team.id, member), name: `${member} · ${team.name}`, color: team.color }))
    : [{ id: team.id, name: team.name, color: team.color }]);

  if (showSolution) {
    const attempts = buzzer ? lastAttempts(buzzer) : [];
    if (!attempts.length) return null;
    return (
      <div data-testid="stop-verdicts" className="flex shrink-0 flex-wrap items-center justify-center gap-2 pb-1">
        <span className="text-xs font-black tracking-wide text-muted-foreground uppercase">{tx("Stop: ki mondta jól?")}</span>
        {attempts.map(({ player: id, right }) => {
          const player = players.find(candidate => candidate.id === id);
          if (!player) return null;
          return (
            <button key={id} type="button" aria-pressed={right}
              onClick={() => dispatch(buzz({ do: "right", player: id, on: !right, now: Date.now() }))}
              className={cn("flex min-h-11 max-w-full items-center gap-2 rounded-full border-2 px-3 py-1 text-sm font-black outline-none transition-all focus-visible:ring-3 focus-visible:ring-ring/60",
                !right && "border-border bg-muted/30")}
              style={right ? {
                borderColor: player.color,
                backgroundColor: `color-mix(in oklch, ${player.color}, transparent 84%)`,
                boxShadow: `0 3px 0 0 color-mix(in oklch, ${player.color}, black 25%)`,
              } : undefined}
            >
              <TeamDisc team={player} size={22} className="shrink-0" />
              <span className="min-w-0 truncate">{player.name}</span>
              <Check className={cn("size-4 shrink-0", !right && "opacity-20")} strokeWidth={3} aria-hidden />
            </button>
          );
        })}
      </div>
    );
  }

  const state = live ?? newBuzzer(now);
  return (
    <StopPanel players={players} buttons={players} manual={manual}
      current={state.current && { id: state.current.player, left: state.current.until - now }}
      queue={state.queue}
      waitFor={id => waitFor(state, id)}
      onStop={id => { haptic("tap"); dispatch(buzz({ do: "stop", player: id, now: Date.now() })); }}
      onDone={id => dispatch(buzz({ do: "done", player: id, now: Date.now() }))} />
  );
}
