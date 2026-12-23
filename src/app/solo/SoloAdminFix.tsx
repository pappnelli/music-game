"use client";

import { useEffect, useMemo, useRef } from "react";
import { Provider } from "react-redux";
import { configureStore, Tuple, type Middleware } from "@reduxjs/toolkit";
import game, { updateSongDetails, type GameState, type Song } from "@/lib/store/gameSlice";
import AdminSongDialog from "../game/components/controldashboard/AdminSongDialog";

/** An administrator fixes the revealed song, with the party game's dialog. Nobody else sees it. */
export default function SoloAdminFix({ song, onFixed }: { song: Song; onFixed: (song: Song) => void }) {
  const fixed = useRef(onFixed);
  useEffect(() => { fixed.current = onFixed; });

  // The dialog talks to a game store. This one shows the solo round and hands back what was saved.
  const snapshot = JSON.stringify(song);
  const store = useMemo(() => {
    const state: GameState = { ...game(undefined, { type: "solo/fix" }), status: "playing", showSolution: true, currentSong: JSON.parse(snapshot) as Song };
    const bridge: Middleware = () => () => action => {
      if (updateSongDetails.match(action)) fixed.current(action.payload);
      return action;
    };
    return configureStore({ reducer: { game: () => state }, middleware: () => new Tuple(bridge) });
  }, [snapshot]);

  return <Provider store={store}><AdminSongDialog song={song} /></Provider>;
}
