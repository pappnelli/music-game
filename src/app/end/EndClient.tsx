"use client";

import ResultSaveNotice from "@/components/ResultSaveNotice";
import { PartyStats } from "@/components/stats/PartyStatsButton";
import AppShell from "@/components/shell/AppShell";
import { useAppSelector } from "@/lib/store/hooks";
import { battleTeams, placesOf } from "@/lib/standings";
import BattleView from "./components/BattleView";
import NoSongsView from "./components/NoSongsView";
import Podium from "./components/Podium";
import PartyResultActions from "./components/PartyResultActions";
import TeamSummary from "./components/TeamSummary";
import WinnerView from "./components/WinnerView";

export default function EndClient() {
  const game = useAppSelector((s) => s.game);
  const { winnerIds, teams } = game;
  const places = placesOf(game);
  const tied = battleTeams(game);

  const winningTeams = teams.filter((t) => winnerIds.includes(t.id));

  return (
    <AppShell focus homeLink={false} fill width="full">
      {/* From a laptop up: the winner and the podium on the left, every team's timeline on the right. */}
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 fit:grid fit:min-h-0 fit:max-w-none fit:flex-1 fit:grid-cols-[minmax(20rem,0.7fr)_minmax(0,1.3fr)] fit:grid-rows-[minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4 fit:min-h-0 fit:overflow-y-auto fit:px-1 fit:pb-3">
          {winningTeams.length === 0 && <NoSongsView />}
          {/* No winner to announce (the songs ran out): the standings still get their podium. */}
          {winningTeams.length === 0 && !tied.length && teams.length > 1 && <Podium teams={teams} places={places} />}
          {tied.length > 0 ? <BattleView teams={tied} place={places[tied[0].id]} />
            : winningTeams.length > 0 && <WinnerView winners={winningTeams} teams={teams} places={places} />}
          {/* Right under the result, also while a play-off is still open. */}
          <PartyResultActions />
          <ResultSaveNotice />
          <PartyStats />
        </div>
        <TeamSummary teams={teams} places={places} />
      </div>
    </AppShell>
  );
}
