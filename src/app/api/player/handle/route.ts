import { and, eq, ne } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { players } from "@/db/schema";
import { handleProblem, normalizeHandle } from "@/lib/handle";
import { msg, translate } from "@/lib/i18n/core";
import { requestLocale } from "@/lib/i18n/server";
import { limit } from "@/lib/server/playerAuth";
import { identity, playerRequest, reply, requirePlayer } from "@/lib/server/playerRequest";

/** Tells a signed-in player, while typing, whether a handle can be taken and if not, why. */
export function GET(request: NextRequest) {
  return playerRequest(request, async () => {
    const player = await db.transaction(async tx => requirePlayer(await identity(tx, request)));
    await limit("handle:" + player, 120);
    const handle = normalizeHandle(request.nextUrl.searchParams.get("value") ?? "").slice(0, 64);
    let problem = handleProblem(handle);
    if (!problem) {
      const [taken] = await db.select({ id: players.id }).from(players).where(and(eq(players.handle, handle), ne(players.id, player))).limit(1);
      if (taken) problem = msg("Ez az azonosító már foglalt.");
    }
    return reply({ handle, problem: problem && translate(requestLocale(request), problem) });
  });
}
