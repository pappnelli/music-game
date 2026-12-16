import type { NextRequest } from "next/server";
import { db } from "@/db";
import { createRoom } from "@/lib/roomTypes";
import { openRoom, roomInvitations } from "@/lib/server/partyRoom";
import { hasPlayerSession, identity, reply, secret } from "@/lib/server/playerRequest";
import { roomRequest, setSeat } from "@/lib/server/roomRequest";

/** The open rooms friends have invited the signed-in player into. */
export function GET(request: NextRequest) {
  return roomRequest(request, async () => {
    if (process.env.ENABLE_PLAYER_PROFILES === "false" || !hasPlayerSession(request)) return reply([]);
    return db.transaction(async tx => {
      const player = await identity(tx, request);
      return reply(player ? await roomInvitations(tx, player) : []);
    });
  });
}

export function POST(request: NextRequest) {
  return roomRequest(request, async () => {
    const input = createRoom.parse(await request.json());
    const credential = secret();
    const room = await db.transaction(tx => openRoom(tx, request, input, credential));
    return setSeat(reply(room), request, room.id, credential);
  });
}
