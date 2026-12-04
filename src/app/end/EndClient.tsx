"use client";

import ResultSaveNotice from "@/components/ResultSaveNotice";
import AppShell from "@/components/shell/AppShell";
import { useAppSelector } from "@/lib/store/hooks";
import NoSongsView from "./components/NoSongsView";
import PartyResultActions from "./components/PartyResultActions";
import TeamSummary from "./components/TeamSummary";
import WinnerView from "./components/WinnerView";

export default function EndClient() {
  const { winnerIds, teams } = useAppSelector((s) => s.game);

  const winningTeams = teams.filter((t) => winnerIds.includes(t.id));

  return (
    <AppShell focus homeLink={false} fill width="full">
      {/* From a laptop up: the winner and the podium on the left, every team's timeline on the right. */}
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 fit:grid fit:min-h-0 fit:max-w-none fit:flex-1 fit:grid-cols-[minmax(20rem,0.7fr)_minmax(0,1.3fr)] fit:grid-rows-[minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4 fit:min-h-0 fit:overflow-y-auto fit:px-1 fit:pb-3">
          {winningTeams.length === 0 && <NoSongsView />}
          {winningTeams.length > 0 && <WinnerView winners={winningTeams} teams={teams} />}
          <ResultSaveNotice />
          <PartyResultActions />
        </div>
        <TeamSummary teams={teams} winnerIds={winnerIds} />
      </div>
    </AppShell>
  );
}
