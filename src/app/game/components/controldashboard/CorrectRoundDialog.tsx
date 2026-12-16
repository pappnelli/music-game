"use client";

import { TeamDisc } from "@/components/Disc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { correctRound } from "@/lib/store/gameSlice";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { cn } from "@/lib/utils";
import { Check, Scale } from "lucide-react";
import { useState } from "react";
import { useT } from "@/lib/i18n/client";

/** Changes the verdict of the revealed round: by the right year, or by the table's own call. */
export default function CorrectRoundDialog() {
  const tx = useT();
  const dispatch = useAppDispatch();
  const { teams, roundWinnerId, currentSong, reached } = useAppSelector((s) => s.game);
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState("");
  if (!currentSong) return null;

  const valid = /^\d{4}$/.test(year) && Number(year) !== currentSong.year;
  const rows = [...teams.filter((team) => reached?.[team.id] === undefined), null];

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (next) setYear(String(currentSong.year)); }}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm"><Scale />{tx("Eredmény javítása")}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto text-left">
        <DialogTitle>{tx("Eredmény javítása")}</DialogTitle>
        <DialogDescription>{tx("A kártyát a következő kör indításakor az kapja meg, aki itt nyer.")}</DialogDescription>

        <form className="flex items-end gap-2" onSubmit={(event) => {
          event.preventDefault();
          if (!valid) return;
          dispatch(correctRound({ year: Number(year) }));
          setOpen(false);
        }}>
          <Field label={tx("A dal helyes éve")} className="min-w-0 flex-1">
            <Input inputMode="numeric" maxLength={4} value={year} onChange={(event) => setYear(event.target.value.replace(/\D/g, ""))} className="text-center font-black tabular-nums" />
          </Field>
          <Button type="submit" disabled={!valid}>{tx("Újraértékelés")}</Button>
        </form>

        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-black tracking-wide uppercase">{tx("Vagy válaszd ki, kié a kártya")}</h3>
          {rows.map((team) => {
            const selected = (team?.id ?? null) === roundWinnerId;
            return (
              <button key={team?.id ?? "nobody"} type="button" aria-pressed={selected}
                onClick={() => { dispatch(correctRound({ winnerId: team?.id ?? null })); setOpen(false); }}
                className={cn("flex min-h-11 items-center gap-2 rounded-md border-2 px-3 py-2 text-left text-sm font-bold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/60",
                  selected ? "border-primary bg-primary/10 shadow-press-sm shadow-primary-deep" : "border-border bg-muted/30 hover:border-primary/50")}>
                {team ? <>
                  <TeamDisc team={team} size={26} className="shrink-0" />
                  <span className={cn("min-w-0 flex-1 truncate", TEAM_NAME_CLASS)} style={teamNameGlowStyle(team.color)}>{team.name}</span>
                </> : <span className="min-w-0 flex-1">{tx("Senki nem kapja")}</span>}
                {selected && <Check className="size-4 shrink-0 text-primary" aria-hidden />}
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
