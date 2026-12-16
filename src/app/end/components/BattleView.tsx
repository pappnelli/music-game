"use client";

import ClipPlayer from "@/components/ClipPlayer";
import { TeamDisc } from "@/components/Disc";
import { useSpotify } from "@/components/SpotifyPlayerProvider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { recordParty } from "@/lib/recordParty";
import { drawBattleSong, skipBattle, submitBattle, type Team } from "@/lib/store/gameSlice";
import { useAppDispatch, useAppSelector, useAppStore } from "@/lib/store/hooks";
import { battleTeams } from "@/lib/standings";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { cn } from "@/lib/utils";
import { Eye, Play, Swords } from "lucide-react";
import { useState } from "react";
import { useT } from "@/lib/i18n/client";
import QRCodeDisplay from "../../game/components/controldashboard/QRCodeDisplay";

/** The play-off of the teams tied on one podium place: one new song, everyone guesses its year. */
export default function BattleView({ teams, place }: { teams: Team[]; place: number }) {
  const tx = useT();
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const { currentSong: song, songs, musicMode } = useAppSelector(state => state.game);
  const { play } = useSpotify();
  const [guesses, setGuesses] = useState<Record<string, string>>({});
  const [revealed, setRevealed] = useState(false);
  const [playFailed, setPlayFailed] = useState(false);
  const spotifyId = song?.spotifyId?.split("/").pop()?.split("?")[0];
  const complete = teams.every(team => /^\d{4}$/.test(guesses[team.id] ?? ""));

  // The history gets the result only once the last tie is settled.
  const recordWhenSettled = () => {
    const game = store.getState().game;
    if (!battleTeams(game).length) recordParty(game);
  };

  const close = () => {
    dispatch(submitBattle({ guesses: Object.fromEntries(teams.map(team => [team.id, Number(guesses[team.id])])) }));
    setGuesses({});
    setRevealed(false);
    recordWhenSettled();
  };

  const skip = () => {
    dispatch(skipBattle());
    recordWhenSettled();
  };

  return (
    <Card variant="hero" className="shrink-0 items-center gap-4 rounded-xl border-primary px-4 py-5 text-center shadow-press-lg shadow-primary-deep animate-pop-in sm:px-6">
      <h1 className="flex flex-col items-center gap-1">
        <span className="flex items-center gap-2 t-h1"><Swords className="size-7 text-primary" />{tx("Zenecsata")}</span>
        <span className="t-section text-muted-foreground">{tx("Döntő a(z) {0}. helyért", { "0": place })}</span>
      </h1>
      <p className="text-sm font-semibold">{tx("Minden csapat tippel egy évszámot. Aki közelebb jár, előrébb végez.")}</p>

      {!song ? (
        songs.length ? <Button size="lg" onClick={() => dispatch(drawBattleSong())}><Play />{tx("Dal indítása")}</Button>
          : <p role="status" className="text-sm font-bold">{tx("Elfogytak a dalok")}</p>
      ) : (
        <>
          {revealed ? (
            <p role="status" className="flex flex-col gap-1 wrap-anywhere">
              <span className="t-display text-primary">{song.year}</span>
              <span className="text-sm font-bold">{song.artist} – {song.title}</span>
            </p>
          ) : song.audioSrc ? <ClipPlayer key={song.id} src={song.audioSrc} />
            : musicMode === "spotify" ? (
              <Button variant="secondary" onClick={async () => setPlayFailed(!spotifyId || await play(spotifyId) !== "ok")}>
                <Play />{tx("Lejátszás")}
              </Button>
            ) : <QRCodeDisplay spotifyId={song.spotifyId} />}
          {playFailed && !revealed && <p role="alert" className="text-xs">{tx("A hang nem indult el. Próbáld újra, vagy válaszd a dalcserét.")}</p>}

          <ul className="flex w-full max-w-sm flex-col gap-2">
            {teams.map(team => (
              <li key={team.id} className="flex items-center gap-2 text-left">
                <TeamDisc team={team} size={26} />
                <span className={cn("min-w-0 flex-1 truncate", TEAM_NAME_CLASS)} style={teamNameGlowStyle(team.color)}>{team.name}</span>
                {revealed && <span className="t-caption">{tx("{0} év eltérés", { "0": Math.abs(Number(guesses[team.id]) - song.year) })}</span>}
                <Input inputMode="numeric" maxLength={4} disabled={revealed} placeholder={tx("Év")}
                  aria-label={tx("{0} tippje", { "0": team.name })} value={guesses[team.id] ?? ""}
                  onChange={event => setGuesses({ ...guesses, [team.id]: event.target.value.replace(/\D/g, "") })}
                  className="w-20 shrink-0 text-center font-black tabular-nums" />
              </li>
            ))}
          </ul>

          {revealed ? <Button size="lg" onClick={close}>{tx("Tovább")}</Button>
            : <Button size="lg" disabled={!complete} onClick={() => setRevealed(true)}><Eye />{tx("Megfejtés felfedése")}</Button>}
        </>
      )}

      <Button variant="outline" size="sm" onClick={skip}>{tx("Maradjon holtverseny")}</Button>
    </Card>
  );
}
