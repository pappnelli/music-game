"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Check, PenLine, Send, X } from "lucide-react";
import { TeamDisc } from "@/components/Disc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/stat-tile";
import { STOP_MS, type StopGuess } from "@/lib/buzzer";
import { artistMatches, titleMatches } from "@/lib/guessMatch";
import { useT } from "@/lib/i18n/client";
import type { RoomView } from "@/lib/roomTypes";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { cn } from "@/lib/utils";

/** The part of the screen that is really visible: on an iPhone the keyboard covers the rest without resizing the page. */
function useVisibleArea(): CSSProperties {
  const [area, setArea] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const read = () => setArea({ top: viewport.offsetTop, height: viewport.height });
    const first = setTimeout(read, 0);
    viewport.addEventListener("resize", read);
    viewport.addEventListener("scroll", read);
    return () => {
      clearTimeout(first);
      viewport.removeEventListener("resize", read);
      viewport.removeEventListener("scroll", read);
    };
  }, []);
  return area
    ? { top: `calc(${area.top}px + max(0.5rem, env(safe-area-inset-top)))`, maxHeight: `calc(${area.height}px - 1rem)` }
    : { top: "max(0.5rem, env(safe-area-inset-top))", maxHeight: "calc(100dvh - 1rem)" };
}

/**
 * Where the answering team types the title and the artist. Mounted for one turn to answer: what is
 * typed is saved while typing, when the time runs out and when the turn ends some other way.
 */
export function GuessPopup({ left, saved, onSave, onSend }: {
  left: number;
  /** What the server already has of this turn, after a reload. */
  saved?: StopGuess;
  onSave: (guess: StopGuess) => Promise<unknown>;
  /** Saves and ends the turn to answer. */
  onSend: (guess: StopGuess) => Promise<boolean>;
}) {
  const tx = useT();
  const area = useVisibleArea();
  const [open, setOpen] = useState(true);
  const [guess, setGuess] = useState<StopGuess>(saved ?? { title: "", artist: "" });
  const [sending, setSending] = useState(false);
  const latest = useRef(guess);
  const stored = useRef(JSON.stringify(saved ?? { title: "", artist: "" }));
  const save = useRef(onSave);
  useEffect(() => { latest.current = guess; save.current = onSave; });

  const flush = useCallback(() => {
    const text = JSON.stringify(latest.current);
    if (text === stored.current) return;
    const before = stored.current;
    stored.current = text;
    save.current(latest.current).catch(() => { if (stored.current === text) stored.current = before; });
  }, []);

  useEffect(() => {
    const timer = setTimeout(flush, 500);
    return () => clearTimeout(timer);
  }, [guess, flush]);
  const ending = left < 700;
  useEffect(() => {
    if (ending) flush();
  }, [ending, guess, flush]);
  useEffect(() => flush, [flush]);

  async function submit() {
    setSending(true);
    const text = JSON.stringify(guess);
    if (await onSend(guess)) stored.current = text;
    setSending(false);
  }

  if (left <= 0) return null;
  const field = (key: keyof StopGuess) => ({
    value: guess[key], maxLength: 200, autoComplete: "off", autoCorrect: "off", spellCheck: false,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setGuess({ ...guess, [key]: event.target.value }),
  });
  return <>
    {!open && (
      <Button type="button" size="lg" variant="secondary" className="w-full" onClick={() => setOpen(true)}>
        <PenLine aria-hidden />{tx("Tipp beírása")}
      </Button>
    )}
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent data-testid="stop-guess" style={area}
        className="translate-y-0 gap-3 overflow-y-auto sm:max-w-md"
        onInteractOutside={event => event.preventDefault()}>
        <DialogHeader className="gap-1 pr-9">
          <DialogTitle className="flex items-center gap-3">
            {tx("Mi ez a dal?")}
            <span className="text-2xl tabular-nums" aria-hidden>{Math.ceil(left / 1000)}</span>
          </DialogTitle>
          <DialogDescription className="text-xs font-semibold">{tx("A többiek csak a felfedéskor látják. Ha lejár az idő, az megy be, amit addig beírtál.")}</DialogDescription>
        </DialogHeader>
        <Progress value={Math.min(left, STOP_MS)} max={STOP_MS} label={tx("Hátralévő idő")} />
        <form className="grid gap-3 pb-1" onSubmit={event => { event.preventDefault(); void submit(); }}>
          <Field label={tx("Cím")}><Input {...field("title")} enterKeyHint="send" /></Field>
          <Field label={tx("Előadó")}><Input {...field("artist")} enterKeyHint="send" /></Field>
          <Button type="submit" size="lg" disabled={sending || !(guess.title.trim() || guess.artist.trim())}>
            <Send aria-hidden />{tx("Küldés")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  </>;
}

/** After the reveal: what each team that stopped the music typed, with a hint whether it matches. */
export function GuessReveal({ room }: { room: RoomView }) {
  const tx = useT();
  const { buzzer, solution } = room;
  if (!buzzer || !solution) return null;
  const teams = buzzer.tried.flatMap(id => room.teams.filter(team => team.id === id));
  if (!teams.length) return null;
  const hint = (label: string, right: boolean) => (
    <span className={cn("flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-black", right ? "bg-accent/20" : "bg-muted text-muted-foreground")}>
      {label}
      {right ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : <X className="size-3.5" strokeWidth={3} aria-hidden />}
      <span className="sr-only">{right ? tx("egyezik") : tx("nem egyezik")}</span>
    </span>
  );
  return (
    <section data-testid="stop-guesses" className="mx-auto flex w-full max-w-md flex-col gap-2">
      <h3 className="t-section text-center text-muted-foreground">{tx("Megállították a zenét")}</h3>
      <ul className="flex flex-col gap-2">
        {teams.map(team => {
          const guess = buzzer.guesses?.[team.id];
          return (
            <li key={team.id} className="flex items-center gap-2.5 rounded-md border-2 border-border bg-muted/40 px-3 py-2">
              <TeamDisc team={team} size={30} />
              <div className="min-w-0 flex-1">
                <p className={cn("wrap-anywhere", TEAM_NAME_CLASS)} style={teamNameGlowStyle(team.color)}>{team.name}</p>
                {guess ? <>
                  <p className="text-sm font-bold wrap-anywhere">{[guess.title, guess.artist].filter(Boolean).join(" – ")}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {hint(tx("Cím"), titleMatches(guess.title, solution.title))}
                    {hint(tx("Előadó"), artistMatches(guess.artist, solution.artist))}
                  </div>
                </> : <p className="text-xs font-semibold text-muted-foreground">{tx("Nem írt be tippet.")}</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
