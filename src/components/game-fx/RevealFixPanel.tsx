"use client";

import { useState, type FormEvent } from "react";
import { Check, Scale } from "lucide-react";
import { TeamDisc } from "@/components/Disc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

interface RevealFixPanelProps {
  /** Who may get the card. */
  teams: readonly { id: string; name: string; color?: string }[];
  winnerId: string | null;
  /** The table's verdict; null: nobody gets the card. */
  onWinner: (id: string | null) => void;
  year: number;
  /** Re-judges the round with this year. */
  onYear: (year: number) => void | Promise<void>;
  /** Said under the year field, e.g. that an administrator's fix is saved to the catalogue too. */
  yearNote?: string;
  /** Said at the bottom, e.g. that the tokens on the timeline can still be dragged. */
  hint?: string;
}

/** After a reveal: who gets the card and what the right year is, one tap each. */
export default function RevealFixPanel({ teams, winnerId, onWinner, year, onYear, yearNote, hint }: RevealFixPanelProps) {
  const tx = useT();
  // null until the field is touched, so it follows a year that changes from elsewhere.
  const [typed, setTyped] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const value = typed ?? String(year);
  const valid = /^(19|20)\d{2}$/.test(value) && Number(value) !== year;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid || pending) return;
    setPending(true);
    try {
      await onYear(Number(value));
      setTyped(null);
    } finally {
      setPending(false);
    }
  }

  const options = [...teams, null];
  return (
    <section data-reveal-fix="" className="flex w-full max-w-md shrink-0 flex-col gap-2 rounded-md border-2 border-secondary/50 bg-secondary/10 p-2 text-left">
      <h3 className="flex items-center gap-1.5 text-xs font-black tracking-wide text-foreground uppercase">
        <Scale className="size-4 text-secondary" aria-hidden />
        {tx("Kié a kártya?")}
      </h3>
      <div role="group" aria-label={tx("Kié a kártya?")} className="flex flex-wrap gap-1.5">
        {options.map((team) => {
          const selected = (team?.id ?? null) === winnerId;
          return (
            <button key={team?.id ?? "nobody"} type="button" aria-pressed={selected} onClick={() => onWinner(team?.id ?? null)}
              className={cn("flex min-h-11 max-w-full min-w-0 items-center gap-1.5 rounded-md border-2 px-2.5 py-1.5 text-xs font-bold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/60",
                selected ? "border-primary bg-primary/15 shadow-press-sm shadow-primary-deep" : "border-border bg-card hover:border-primary/50")}>
              {team ? <>
                <TeamDisc team={team} size={22} className="shrink-0" />
                <span className="min-w-0 truncate">{team.name}</span>
              </> : <span>{tx("Senki")}</span>}
              {selected && <Check className="size-3.5 shrink-0 text-primary" aria-hidden />}
            </button>
          );
        })}
      </div>
      <form className="flex items-center gap-2" onSubmit={submit}>
        <label className="flex min-w-0 flex-1 items-center gap-2 text-xs font-black tracking-wide text-foreground uppercase">
          <span className="shrink-0">{tx("Helyes év")}</span>
          <Input inputMode="numeric" maxLength={4} value={value} onChange={(event) => setTyped(event.target.value.replace(/\D/g, ""))}
            onKeyDown={(event) => event.stopPropagation()} className="h-11 min-w-0 text-center text-base font-black tabular-nums" />
        </label>
        <Button type="submit" variant="secondary" className="h-11 shrink-0" disabled={!valid || pending}>{tx("Javítás")}</Button>
      </form>
      {yearNote && <p className="text-[0.7rem] leading-snug font-semibold text-muted-foreground">{yearNote}</p>}
      {hint && <p className="text-[0.7rem] leading-snug font-semibold text-muted-foreground">{hint}</p>}
    </section>
  );
}
