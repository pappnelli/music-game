import { after, type NextRequest } from "next/server";
import { db } from "@/db";
import { teamResults } from "@/lib/gameResults";
import { battleTeams } from "@/lib/standings";
import { inviteToRoom, joinRoom, roomCommand } from "@/lib/roomTypes";
import { applyCommand, inviteFriend, quietCommand, readRoom, registerTeam, saveRoom, sendRoomInvitation, viewRoom } from "@/lib/server/partyRoom";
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
      if (body?.action === "invite") {
        const invitation = await inviteFriend(tx, request, seat, inviteToRoom.parse(body).friend);
        await saveRoom(tx, seat.room);
        after(() => sendRoomInvitation(invitation));
        return reply(viewRoom(seat));
      }
      const command = roomCommand.parse(body);
      applyCommand(seat, command);
      await saveRoom(tx, seat.room, quietCommand(command.action));
      // A finished room goes into the history of the profile signed in on the host's device.
      const { game, rules } = seat.room.state;
      if (seat.host && game?.status === "finished" && !battleTeams(game).length && process.env.ENABLE_PLAYER_PROFILES !== "false") {
        const player = await identity(tx, request);
        if (player) await saveResult(tx, player, { id, kind: "room", deck: rules.deck, teams: teamResults(game) });
      }
      return reply(viewRoom(seat));
    });
  });
}
