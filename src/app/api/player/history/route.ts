import { NextRequest } from "next/server";
import { db } from "@/db";
import { newResult } from "@/lib/historyTypes";
import { limit } from "@/lib/server/playerAuth";
import { playerHistory, saveResult } from "@/lib/server/playerHistory";
import { identity, playerRequest, reply, requirePlayer, hasPlayerSession } from "@/lib/server/playerRequest";

export function GET(request: NextRequest) {
  return playerRequest(request, async () => {
    return db.transaction(async tx => reply(await playerHistory(tx, requirePlayer(await identity(tx, request)))));
  });
}

export function POST(request: NextRequest) {
  return playerRequest(request, async () => {
    const body = await request.json();
    // Guests finish games too: without a profile there is simply nothing to save.
    if (!hasPlayerSession(request)) return reply({ saved: false });
    const result = newResult.parse(body);
    const player = await db.transaction(tx => identity(tx, request));
    if (!player) return reply({ saved: false });
    await limit("history:" + player, 60);
    await db.transaction(tx => saveResult(tx, player, result));
    return reply({ saved: true });
  });
}
