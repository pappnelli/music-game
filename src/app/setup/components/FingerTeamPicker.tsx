"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Stepper } from "@/components/ui/stepper";
import { useT } from "@/lib/i18n/client";
import { TEAM_COLORS } from "@/lib/teamColors";
import { cn } from "@/lib/utils";
import { Fingerprint, RotateCcw, Shuffle } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";

type Point = { id: number; x: number; y: number; color?: string };
type Mode = "hold" | "tap";

/** How long the fingers have to stay as they are before they are split. */
const HOLD_MS = 2500;

function split(points: Point[], teams: number): Point[] {
  const order = points.map((_, index) => index);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const colors = [...TEAM_COLORS].sort(() => Math.random() - 0.5);
  const out = [...points];
  // Dealt in turn, so the teams differ by one player at most.
  order.forEach((point, turn) => { out[point] = { ...out[point], color: colors[turn % teams] }; });
  return out;
}

export default function FingerTeamPicker() {
  const tx = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <Fingerprint />
        {tx("Ujjas csapatsorsoló")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex h-[94dvh] flex-col gap-3 sm:max-w-2xl">
          <DialogHeader className="shrink-0">
            <DialogTitle className="flex items-center gap-2.5 pr-8">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-accent bg-accent/10 shadow-press-sm">
                <Fingerprint className="size-4 text-accent" />
              </span>
              {tx("Ujjas csapatsorsoló")}
            </DialogTitle>
          </DialogHeader>
          <Picker />
        </DialogContent>
      </Dialog>
    </>
  );
}

function Picker() {
  const tx = useT();
  const [teams, setTeams] = useState(2);
  const [mode, setMode] = useState<Mode>(() => navigator.maxTouchPoints >= 2 ? "hold" : "tap");
  const [points, setPoints] = useState<Point[]>([]);
  const nextTapId = useRef(-1);
  const done = points.some(point => point.color);
  const enough = points.length >= teams;
  // Changes when a finger arrives or leaves, not when one moves: that restarts the countdown.
  const fingers = points.map(point => point.id).join(",");

  useEffect(() => {
    if (mode !== "hold" || done || !enough) return;
    const timer = setTimeout(() => {
      setPoints(current => split(current, teams));
      navigator.vibrate?.(120);
    }, HOLD_MS);
    return () => clearTimeout(timer);
  }, [mode, done, enough, fingers, teams]);

  function place(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  function down(event: PointerEvent<HTMLDivElement>) {
    if (mode === "tap") {
      if (done) return;
      const id = nextTapId.current--;
      setPoints([...points, { id, ...place(event) }]);
      return;
    }
    if (event.pointerType !== "touch") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const finger = { id: event.pointerId, ...place(event) };
    // A finger after a finished draw starts the next one.
    setPoints(current => [...(current.some(point => point.color) ? [] : current), finger]);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (mode !== "hold") return;
    const spot = place(event);
    const id = event.pointerId;
    setPoints(current => current.map(point => point.id === id && !point.color ? { ...point, ...spot } : point));
  }

  function up(event: PointerEvent<HTMLDivElement>) {
    if (mode !== "hold") return;
    const id = event.pointerId;
    // After the draw the rings stay where they are, for everyone to read.
    setPoints(current => current.some(point => point.color) ? current : current.filter(point => point.id !== id));
  }

  const hint = done ? tx("Kész! Az egyforma színűek egy csapat.")
    : mode === "tap" ? (enough ? tx("{0} játékos. Sorsolhatsz.", { "0": points.length }) : tx("Mindenki koppintson egyszer a mezőre."))
    : !points.length ? tx("Mindenki tegye egy ujját a mezőre, és tartsa ott.")
    : !enough ? tx("Legalább {0} ujj kell.", { "0": teams })
    : tx("Tartsátok… {0} ujj", { "0": points.length });

  return (
    <>
      <div className="flex shrink-0 items-center justify-between gap-3">
        <span className="text-sm font-bold">{tx("Hány csapat legyen?")}</span>
        <Stepper value={teams} min={2} max={TEAM_COLORS.length} label={tx("Hány csapat legyen?")}
          decreaseLabel={tx("Eggyel kevesebb csapat")} increaseLabel={tx("Eggyel több csapat")}
          onChange={(value) => { setTeams(value ?? 2); setPoints([]); }} />
      </div>
      <SegmentedControl<Mode> className="shrink-0" label={tx("Sorsolás módja")} value={mode}
        onValueChange={(next) => { setMode(next); setPoints([]); }}
        options={[{ value: "hold", label: tx("Ujjakkal") }, { value: "tap", label: tx("Koppintással") }]} />
      <div
        data-finger-area
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onContextMenu={event => event.preventDefault()}
        className={cn("relative min-h-0 flex-1 touch-none overflow-hidden rounded-lg border-2 border-dashed border-primary/40 bg-muted/40 select-none [-webkit-touch-callout:none]",
          done && "border-solid border-primary")}
      >
        {points.map(point => (
          <span key={point.id} aria-hidden data-finger
            className={cn("pointer-events-none absolute size-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-8 animate-pop-in-fast transition-[border-color,background-color] duration-300",
              mode === "tap" && "size-16 border-6", !point.color && "border-muted-foreground/50 bg-muted-foreground/10")}
            style={{ left: point.x, top: point.y, ...(point.color ? { borderColor: point.color, backgroundColor: `color-mix(in oklch, ${point.color} 35%, transparent)`, boxShadow: `0 0 28px ${point.color}` } : {}) }}
          />
        ))}
        <p role="status" className="pointer-events-none absolute inset-x-0 bottom-3 px-4 text-center text-sm font-bold text-muted-foreground">{hint}</p>
      </div>
      {(mode === "tap" || done) && (
        <div className="flex shrink-0 justify-center gap-3 pb-1.5">
          <Button type="button" variant="outline" disabled={!points.length} onClick={() => setPoints([])}>
            <RotateCcw />{tx("Újra")}
          </Button>
          {mode === "tap" && <Button type="button" disabled={!enough} onClick={() => setPoints(split(points, teams))}>
            <Shuffle />{tx("Sorsolás")}
          </Button>}
        </div>
      )}
    </>
  );
}
