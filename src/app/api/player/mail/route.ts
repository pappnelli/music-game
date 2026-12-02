import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db } from "@/db";
import { players } from "@/db/schema";
import { mailSettings } from "@/lib/historyTypes";
import { identity, playerRequest, reply, requirePlayer } from "@/lib/server/playerRequest";

export function GET(request: NextRequest) {
  return playerRequest(request, async () => {
    return db.transaction(async tx => {
      const player = requirePlayer(await identity(tx, request));
      const [settings] = await tx.select({ friends: players.mailFriends, duels: players.mailDuels })
        .from(players).where(eq(players.id, player));
      return reply(settings);
    });
  });
}

export function POST(request: NextRequest) {
  return playerRequest(request, async () => {
    const { friends, duels } = mailSettings.parse(await request.json());
    return db.transaction(async tx => {
      const player = requirePlayer(await identity(tx, request));
      await tx.update(players).set({ mailFriends: friends, mailDuels: duels }).where(eq(players.id, player));
      return reply({ friends, duels });
    });
  });
}
