"use client";

import { useMemo } from "react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import Link from "next/link";
import ShareResultButton from "@/components/ShareResultButton";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";
import type { RoomView } from "@/lib/roomTypes";
import game, { type GameState } from "@/lib/store/gameSlice";
import { ranked } from "@/lib/standings";
import NoSongsView from "../end/components/NoSongsView";
import Podium from "../end/components/Podium";
import TeamSummary from "../end/components/TeamSummary";
import WinnerView from "../end/components/WinnerView";

/** The main game's winner screen, fed from the room instead of this browser's own party. */
export default function RoomEnd({ room }: { room: RoomView }) {
  const tx = useT();
  // The end screen's parts read the game store; a finished room no longer changes, so one snapshot serves them.
  const snapshot = JSON.stringify(room.stats ?? {});
  const store = useMemo(() => {
    const { podium, ...stats } = JSON.parse(snapshot) as Partial<NonNullable<RoomView["stats"]>>;
    const state: GameState = { ...game(undefined, { type: "room/end" }), ...stats, status: "finished", reached: podium ? {} : undefined };
    return configureStore({ reducer: { game: () => state } });
  }, [snapshot]);
  const places = room.places ?? {};
  const winners = room.teams.filter(team => room.winnerIds.includes(team.id));
  const scores = ranked(room.teams, places).map(team => ({ name: team.name, score: tx("{0} szerzett kártya", { "0": Math.max(0, team.cards.length - 1) }) }));

  return (
    <Provider store={store}>
      <div data-testid="room-end" className="mx-auto flex w-full max-w-4xl flex-col gap-4 fit:grid fit:max-w-none fit:grid-cols-[minmax(20rem,0.7fr)_minmax(0,1.3fr)] fit:items-start">
        <div className="flex min-w-0 flex-col gap-4 fit:px-1 fit:pb-3">
          {winners.length ? <WinnerView winners={winners} teams={room.teams} places={places} /> : <>
            <NoSongsView />
            {room.teams.length > 1 && <Podium teams={room.teams} places={places} />}
          </>}
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild><Link href="/buliszoba">{tx("Új buliszoba")}</Link></Button>
            <ShareResultButton scores={scores} />
          </div>
        </div>
        <TeamSummary teams={room.teams} places={places} />
      </div>
    </Provider>
  );
}
