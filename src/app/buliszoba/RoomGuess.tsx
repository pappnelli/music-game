"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { PenLine, Send } from "lucide-react";
import StopList from "@/components/buzzer/StopList";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/stat-tile";
import type { StopGuess } from "@/lib/buzzer";
import { useT } from "@/lib/i18n/client";
import type { RoomView } from "@/lib/roomTypes";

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
export function GuessPopup({ left, total, saved, onSave, onSend }: {
  left: number;
  /** How long the turn to answer is in all, in ms. */
  total: number;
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
        className="translate-y-0 gap-3 overflow-y-auto max-sm:bottom-auto max-sm:rounded-b-xl max-sm:border-b-2 sm:max-w-md"
        onInteractOutside={event => event.preventDefault()}>
        <DialogHeader className="gap-1 pr-9">
          <DialogTitle className="flex items-center gap-3">
            {tx("Mi ez a dal?")}
            <span className="text-2xl tabular-nums" aria-hidden>{Math.ceil(left / 1000)}</span>
          </DialogTitle>
          <DialogDescription className="text-xs font-semibold">{tx("A többiek csak a felfedéskor látják. Ha lejár az idő, az megy be, amit addig beírtál.")}</DialogDescription>
        </DialogHeader>
        <Progress value={Math.min(left, total)} max={total} label={tx("Hátralévő idő")} />
        <form className="grid gap-3 pb-1" onSubmit={event => { event.preventDefault(); void submit(); }}>
          <Field label={tx("Előadó")}><Input {...field("artist")} enterKeyHint="send" /></Field>
          <Field label={tx("Cím")}><Input {...field("title")} enterKeyHint="send" /></Field>
          <Button type="submit" size="lg" disabled={sending || !(guess.title.trim() || guess.artist.trim())}>
            <Send aria-hidden />{tx("Küldés")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  </>;
}

/** After the reveal: who stopped the music, in that order, and what they typed if answers are typed. */
export function GuessReveal({ room }: { room: RoomView }) {
  const { buzzer, solution } = room;
  if (!buzzer || !solution) return null;
  const teams = buzzer.tried.flatMap(id => room.teams.filter(team => team.id === id));
  return <StopList players={teams} typed={room.settings?.answers === "text"} guesses={buzzer.guesses} />;
}
