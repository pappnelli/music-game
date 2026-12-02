import type { NextRequest } from "next/server";
import { db } from "@/db";
import { teamResults } from "@/lib/gameResults";
import { joinRoom, roomCommand } from "@/lib/roomTypes";
import { applyCommand, readRoom, registerTeam, saveRoom, viewRoom } from "@/lib/server/partyRoom";
import { saveResult } from "@/lib/server/playerHistory";
import { identity, reply, secret } from "@/lib/server/playerRequest";
import { roomRequest, setSeat } from "@/lib/server/roomRequest";

type Context = { params: Promise<{ id: string }> };
export function GET(request: NextRequest, context: Context) {
  return roomRequest(request, async () => {
    const { id } = await context.params;
    return db.transaction(async tx => reply(viewRoom(await readRoom(tx, request, id, false))));
  });
}
export function POST(request: NextRequest, context: Context) {
  return roomRequest(request, async () => {
    const { id } = await context.params;
    const body = await request.json();
    return db.transaction(async tx => {
      const seat = await readRoom(tx, request, id, true);
      if (body?.action === "join") {
        const credential = secret();
        registerTeam(seat, joinRoom.parse(body.team), credential);
        await saveRoom(tx, seat.room);
        return setSeat(reply(viewRoom(seat)), request, id, credential);
      }
      applyCommand(seat, roomCommand.parse(body));
      await saveRoom(tx, seat.room);
      // A finished room goes into the history of the profile signed in on the host screen.
      const { game, rules } = seat.room.state;
      if (seat.host && game?.status === "finished" && process.env.ENABLE_PLAYER_PROFILES !== "false") {
        const player = await identity(tx, request);
        if (player) await saveResult(tx, player, { id, kind: "room", deck: rules.deck, teams: teamResults(game) });
      }
      return reply(viewRoom(seat));
    });
  });
}
