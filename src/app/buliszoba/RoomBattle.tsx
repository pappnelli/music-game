"use client";

import { useState } from "react";
import { TeamDisc } from "@/components/Disc";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n/client";
import type { RoomCommand, RoomView } from "@/lib/roomTypes";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { cn } from "@/lib/utils";
import { Eye, Play, Swords } from "lucide-react";

interface Props {
  room: RoomView;
  disabled: boolean;
  command: (action: RoomCommand["action"], fields?: { year?: number }) => Promise<boolean>;
}

/** The play-off in a party room: the tied phones guess the year. The room page plays the song above this. */
export default function RoomBattle({ room, disabled, command }: Props) {
  const tx = useT();
  const battle = room.battle!;
  const tied = room.teams.filter(team => battle.teamIds.includes(team.id));
  const playing = tied.some(team => team.id === room.teamId);
  const everyone = battle.teamIds.every(id => battle.guessed.includes(id));

  return (
    <Card variant="hero" className="mx-auto w-full max-w-lg items-center gap-4 rounded-xl border-primary px-4 py-5 text-center shadow-press-lg shadow-primary-deep animate-pop-in sm:px-6">
      <h2 className="flex flex-col items-center gap-1">
        <span className="flex items-center gap-2 t-h1"><Swords className="size-7 text-primary" />{tx("Zenecsata")}</span>
        <span className="t-section text-muted-foreground">{tx("Döntő a(z) {0}. helyért", { "0": battle.place })}</span>
      </h2>

      {battle.solution ? (
        <p role="status" className="flex flex-col gap-1 wrap-anywhere">
          <span className="t-display text-primary">{battle.solution.year}</span>
          <span className="text-sm font-bold">{battle.solution.artist} – {battle.solution.title}</span>
        </p>
      ) : !battle.playback && <p className="text-sm font-semibold">{!battle.open ? tx("Minden csapat tippel egy évszámot. Aki közelebb jár, előrébb végez.")
          : room.mode === "phones" ? tx("Elindult a párbaj dala.") : tx("Szól a dal a közös kijelzőn.")}</p>}

      <ul className="flex w-full max-w-sm flex-col gap-2">
        {tied.map(team => {
          const guess = battle.guesses?.[team.id];
          return (
            <li key={team.id} className="flex items-center gap-2 text-left">
              <TeamDisc team={team} size={26} />
              <span className={cn("min-w-0 flex-1 truncate", TEAM_NAME_CLASS)} style={teamNameGlowStyle(team.color)}>{team.name}</span>
              {battle.solution && guess !== undefined
                ? <span className="text-sm font-black tabular-nums">{guess} · {tx("{0} év eltérés", { "0": Math.abs(guess - battle.solution.year) })}</span>
                : battle.open && <span className="t-caption">{battle.guessed.includes(team.id) ? tx("Tipp megvan") : tx("Gondolkodik…")}</span>}
            </li>
          );
        })}
      </ul>

      {playing && battle.open && !battle.solution && <GuessForm key={room.round} sent={battle.mine} disabled={disabled}
        onSend={year => void command("battleGuess", { year })} />}
      {!room.host && !playing && <p className="t-caption">{tx("Ti nem vagytok döntetlenben, várjátok meg a párbaj végét.")}</p>}

      {room.host && <div className="flex flex-wrap justify-center gap-3">
        {battle.solution ? <Button size="lg" disabled={disabled} onClick={() => void command("battleNext")}>{tx("Tovább")}</Button>
          : battle.open ? <Button size="lg" disabled={disabled || !everyone} onClick={() => void command("battleReveal")}><Eye />{tx("Megfejtés felfedése")}</Button>
          : battle.songsLeft ? <Button size="lg" disabled={disabled} onClick={() => void command("battleStart")}><Play />{tx("Dal indítása")}</Button>
          : <p role="status" className="text-sm font-bold">{tx("Elfogytak a dalok")}</p>}
        <Button size="lg" variant="outline" disabled={disabled} onClick={() => void command("battleSkip")}>{tx("Maradjon holtverseny")}</Button>
      </div>}
    </Card>
  );
}

/** A phone's year guess; it can be changed until the host reveals the song. */
function GuessForm({ sent, disabled, onSend }: { sent?: number; disabled: boolean; onSend: (year: number) => void }) {
  const tx = useT();
  const [year, setYear] = useState(sent === undefined ? "" : String(sent));
  const valid = /^[12][0-9]{3}$/.test(year);

  return (
    <form className="grid w-full max-w-sm gap-2" onSubmit={event => { event.preventDefault(); if (valid) onSend(Number(year)); }}>
      <Field label={tx("A tippetek")}>
        <Input inputMode="numeric" maxLength={4} placeholder={tx("Év")} value={year}
          onChange={event => setYear(event.target.value.replace(/[^0-9]/g, ""))} className="text-center font-black tabular-nums" />
      </Field>
      <Button type="submit" size="xl" disabled={disabled || !valid || Number(year) === sent}>
        {sent === undefined ? tx("Tipp elküldése") : tx("Tipp módosítása")}
      </Button>
      {sent !== undefined && <p role="status" className="t-caption">{tx("Elküldött tipp: {0}", { "0": sent })}</p>}
    </form>
  );
}
