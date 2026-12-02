"use client";

import { useState } from "react";
import { demoSongs } from "@/lib/warmupDeck";
import { startSolo } from "@/lib/soloGame";
import TimelineGame from "../solo/TimelineGame";

export default function DemoClient() {
  const [game, setGame] = useState(() => startSolo(demoSongs, [1800, 1900]));
  return <TimelineGame game={game} update={setGame} demo />;
}
