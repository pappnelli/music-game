"use client";

import { useEffect, useMemo, useRef } from "react";
import { Provider } from "react-redux";
import { configureStore, Tuple, type Middleware } from "@reduxjs/toolkit";
import RevealFixPanel from "@/components/game-fx/RevealFixPanel";
import { toast } from "@/components/ui/use-toast";
import { useT } from "@/lib/i18n/client";
import { messageOf } from "@/lib/playerClient";
import type { RoomCommand, RoomView } from "@/lib/roomTypes";
import game, { updateSongDetails, type GameState, type Song } from "@/lib/store/gameSlice";
import AdminSongDialog, { saveSongToCatalog, useIsAdmin } from "../game/components/controldashboard/AdminSongDialog";

type Command = (action: RoomCommand["action"], fields?: Partial<RoomCommand>) => Promise<boolean>;

/**
 * What can be put right in a revealed round: the host decides who gets the card and what the year
 * is, and an administrator fixes the song itself, from any seat. The parts are the main game's.
 */
export default function RoomFixes({ room, song, command }: { room: RoomView; song: Song; command: Command }) {
  const tx = useT();
  const admin = useIsAdmin();
  const send = useRef(command);
  useEffect(() => { send.current = command; });

  // The admin dialog talks to a game store. This one shows the room's round and turns what the dialog
  // dispatches into a room command; the verdict is the server's to keep or recount.
  const snapshot = JSON.stringify([song, room.roundWinnerId]);
  const store = useMemo(() => {
    const [currentSong, roundWinnerId] = JSON.parse(snapshot) as [Song, string | null];
    const state: GameState = { ...game(undefined, { type: "room/fixes" }), status: "playing", showSolution: true, currentSong, roundWinnerId };
    const bridge: Middleware = () => () => action => {
      if (updateSongDetails.match(action)) {
        const { title, artist, year } = action.payload;
        void send.current("songFix", { title, artist, year });
      }
      return action;
    };
    return configureStore({ reducer: { game: () => state }, middleware: () => new Tuple(bridge) });
  }, [snapshot]);

  const inCatalog = admin && !song.audioSrc && !song.id.startsWith("spotify:");
  async function fixYear(year: number) {
    // The game first: the table does not wait for the catalogue, and keeps the fix if saving fails.
    if (!await send.current("correct", { year })) return;
    if (!inCatalog) return void toast(tx("Az év javítva ebben a játékban."));
    try {
      await saveSongToCatalog(song.id, { year }, tx);
      toast(tx("Az év javítva, a daltárban is."));
    } catch (problem) {
      toast(tx("Az év ebben a játékban javítva, de a daltárba nem került be: {0}", { "0": messageOf(problem) }));
    }
  }

  if (!room.host && !admin) return null;
  return (
    <div data-testid="room-fixes" className="flex w-full min-w-0 flex-col items-center gap-2">
      {room.host && <RevealFixPanel
        teams={room.teams.filter(team => !room.reached?.includes(team.id))}
        winnerId={room.roundWinnerId}
        onWinner={winnerId => void send.current("correct", { winnerId })}
        year={song.year}
        onYear={fixYear}
        yearNote={inCatalog ? tx("Admin vagy: az év a daltárban is átíródik.") : undefined}
        hint={tx("Félrenyomás volt? Koppints a tokenre, majd az új helyére, vagy húzd át. A kört újraszámoljuk.")} />}
      {admin && <Provider store={store}><AdminSongDialog song={song} /></Provider>}
    </div>
  );
}
