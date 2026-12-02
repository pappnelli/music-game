import type { NextRequest } from "next/server";
import { db } from "@/db";
import { createRoom } from "@/lib/roomTypes";
import { openRoom } from "@/lib/server/partyRoom";
import { reply, secret } from "@/lib/server/playerRequest";
import { roomRequest, setSeat } from "@/lib/server/roomRequest";

export function POST(request: NextRequest) {
  return roomRequest(request, async () => {
    const input = createRoom.parse(await request.json());
    const credential = secret();
    const room = await db.transaction(tx => openRoom(tx, request, input, credential));
    return setSeat(reply(room), request, room.id, credential);
  });
}
