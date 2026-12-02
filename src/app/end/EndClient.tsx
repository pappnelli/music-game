"use client";

import AppBackground from "@/components/AppBackground";
import ResultSaveNotice from "@/components/ResultSaveNotice";
import Disc from "@/components/Disc";
import ThemeToggle from "@/components/ThemeToggle";
import { useAppSelector } from "@/lib/store/hooks";
import { useEdgeFadeStyle } from "@/lib/useEdgeFade";
import { useRef } from "react";
import NoSongsView from "./components/NoSongsView";
import PartyResultActions from "./components/PartyResultActions";
import TeamSummary from "./components/TeamSummary";
import WinnerView from "./components/WinnerView";

export default function EndClient() {
  const { winnerIds, teams } = useAppSelector((s) => s.game);
  const mainRef = useRef<HTMLElement>(null);
  const mainFadeStyle = useEdgeFadeStyle(mainRef, "y");

  const winningTeams = teams.filter((t) => winnerIds.includes(t.id));

  return (
    <div className="relative flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      <AppBackground />

      <header className="flex items-center justify-between gap-3 border-b-2 border-border pt-[calc(0.75rem+env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-3 pl-[max(1rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))]">
        <div className="flex items-center gap-2">
          <Disc size={22} spin shadow="0 1px 0 0 color-mix(in oklch, var(--primary), black 30%)" />
          <h1 className="text-lg font-black tracking-tight text-foreground">Music Game</h1>
        </div>
        <ThemeToggle />
      </header>

      <main ref={mainRef} style={mainFadeStyle} className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto flex max-w-4xl flex-col gap-6">
          {winningTeams.length === 0 && <NoSongsView />}
          {winningTeams.length > 0 && <WinnerView winners={winningTeams} />}

          <ResultSaveNotice />
          <PartyResultActions />
          <div className="mb-1.5 flex min-h-0 flex-1 flex-col">
            <TeamSummary teams={teams} />
          </div>
        </div>
      </main>
    </div>
  );
}
