"use client";

import { useEffect, useState } from "react";
import { Check, Hand, Timer } from "lucide-react";
import { TeamDisc } from "@/components/Disc";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/stat-tile";
import { STOP_MS } from "@/lib/buzzer";
import { useT } from "@/lib/i18n/client";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { cn } from "@/lib/utils";

/** Someone with a stop button: a team, or one of its members. */
export interface StopPlayer {
  id: string;
  name: string;
  color: string;
  icon?: string;
}

/** The time on this device's clock, refreshed while `running`. */
export function useNow(running: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const read = () => setNow(Date.now());
    const first = setTimeout(read, 0);
    const timer = setInterval(read, 200);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [running]);
  return now;
}

/**
 * Who is answering and who waits, and under that the stop buttons. It only draws: the caller owns
 * the order, the ten seconds and the cooldowns.
 */
export default function StopPanel({ players, buttons, current, queue, waitFor, onStop, onDone, disabled, manual, big, total = STOP_MS }: {
  /** How long one answer may take, in ms. */
  total?: number;
  /** Everyone who can appear as answering or waiting. */
  players: StopPlayer[];
  /** The stop buttons of this screen: all players on a shared device, one on a phone. */
  buttons: StopPlayer[];
  current: { id: string; left: number } | null;
  queue: string[];
  /** How much music has to play before this player may stop again, in ms. */
  waitFor: (id: string) => number;
  onStop: (id: string) => void;
  /** Ends the running answer early; absent where this screen may not. */
  onDone?: (id: string) => void;
  disabled?: boolean;
  /** Nothing on this device can pause the music. */
  manual?: boolean;
  big?: boolean;
}) {
  const tx = useT();
  const answering = players.find(player => player.id === current?.id);
  const waiting = queue.flatMap(id => players.filter(player => player.id === id));
  const left = Math.min(total, Math.max(0, current?.left ?? 0));

  return (
    <section data-testid="stop-panel" aria-label={tx("Stop, tudom!")} className="flex w-full min-w-0 shrink-0 flex-col gap-2">
      {current && answering && (
        <div role="status" className="flex animate-pop-in-fast flex-col gap-2 rounded-lg border-2 bg-popover p-3 shadow-press-md"
          style={{ borderColor: answering.color }}>
          <div className="flex min-w-0 items-center gap-3">
            <TeamDisc team={answering} size={36} />
            <p className="min-w-0 flex-1">
              <span className={cn("block wrap-anywhere", TEAM_NAME_CLASS)} style={teamNameGlowStyle(answering.color)}>{answering.name}</span>
              <span className="block text-xs font-bold text-muted-foreground">
                {manual ? tx("Ő válaszol. Állítsátok meg a zenét arra a készüléken, amelyiken szól.") : tx("A zene áll, most csak ő válaszol.")}
              </span>
            </p>
            <span data-testid="stop-countdown" className="shrink-0 text-3xl font-black tabular-nums" aria-hidden>{Math.ceil(left / 1000)}</span>
            {onDone && (
              <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => onDone(answering.id)}>
                <Check aria-hidden />{tx("Kész")}
              </Button>
            )}
          </div>
          <Progress value={left} max={total} label={tx("Hátralévő idő")} />
          {waiting.length > 0 && (
            <p data-testid="stop-queue" className="text-xs font-bold wrap-anywhere">
              {tx("Utána: {0}", { "0": waiting.map((player, index) => `${index + 1}. ${player.name}`).join(" · ") })}
            </p>
          )}
        </div>
      )}

      {buttons.length > 0 && (
        <div className={cn("flex min-w-0 flex-wrap justify-center gap-2 pb-1", big && "flex-col")}>
          {buttons.map(player => {
            const place = queue.indexOf(player.id);
            const own = current?.id === player.id;
            const wait = own || place >= 0 ? 0 : waitFor(player.id);
            const state = own ? tx("Te válaszolsz") : place >= 0 ? tx("Sorban: {0}.", { "0": place + 1 }) : wait > 0 ? tx("{0} mp zene múlva", { "0": Math.ceil(wait / 1000) }) : null;
            return (
              <button key={player.id} type="button" data-stop-player={player.id}
                disabled={disabled || state !== null}
                onClick={() => onStop(player.id)}
                aria-label={state ? `${player.name} · ${state}` : tx("Stop, tudom! · {0}", { "0": player.name })}
                className={cn(
                  "flex min-w-0 items-center gap-2 rounded-full border-2 bg-card text-left font-black outline-none transition-[color,background-color,border-color,box-shadow,opacity,translate,scale,rotate] select-none touch-manipulation focus-visible:ring-3 focus-visible:ring-ring/60 active:translate-y-[3px] active:!shadow-none disabled:pointer-events-none disabled:translate-y-[3px] disabled:opacity-60 disabled:!shadow-none",
                  big ? "min-h-16 w-full justify-center px-5 py-2 text-lg" : "min-h-11 max-w-full px-3 py-1 text-sm",
                )}
                style={{
                  borderColor: player.color,
                  backgroundColor: `color-mix(in oklch, ${player.color}, transparent 84%)`,
                  boxShadow: `0 3px 0 0 color-mix(in oklch, ${player.color}, black 25%)`,
                }}
              >
                {wait > 0 ? <Timer className={big ? "size-6 shrink-0" : "size-4 shrink-0"} aria-hidden /> : <Hand className={big ? "size-6 shrink-0" : "size-4 shrink-0"} aria-hidden />}
                <span className="min-w-0">
                  <span className="block truncate">{big ? tx("Stop, tudom!") : player.name}</span>
                  {state && <span className="block text-[0.65rem] leading-tight font-bold">{state}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
