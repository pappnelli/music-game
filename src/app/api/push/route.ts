import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { msg } from "@/lib/i18n/core";
import { saveSubscription } from "@/lib/server/push";
import { allowedEndpoint, vapidKeys } from "@/lib/server/webPush";
import { playerSession, PlayerError, playerRequest, reply, requirePlayer } from "@/lib/server/playerRequest";

const body = z.object({ action: z.enum(["status", "subscribe", "unsubscribe"]), endpoint: z.string().max(1000).optional() });

/** The public key a browser needs to subscribe; `null` means push is not configured. */
export function GET(request: NextRequest) {
  return playerRequest(request, async () => reply({ publicKey: vapidKeys()?.publicKey ?? null }));
}

export function POST(request: NextRequest) {
  return playerRequest(request, async () => {
    const { action, endpoint } = body.parse(await request.json());
    return db.transaction(async tx => {
      const active = await playerSession(tx, request);
      const player = requirePlayer(active?.player ?? null);
      const session = active!.id;
      if (!endpoint) return reply({ subscribed: false });
      const own = and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.player, player));
      if (action === "subscribe") {
        if (!vapidKeys()) throw new PlayerError(503, msg("A push értesítés nincs beállítva."));
        if (!allowedEndpoint(endpoint)) throw new PlayerError(400, msg("Ez az értesítési szolgáltatás nem támogatott."));
        await saveSubscription(tx, player, session, endpoint);
        return reply({ subscribed: true });
      }
      if (action === "unsubscribe") {
        await tx.delete(pushSubscriptions).where(own);
        return reply({ subscribed: false });
      }
      const [row] = await tx.select({ session: pushSubscriptions.session }).from(pushSubscriptions).where(own);
      return reply({ subscribed: row?.session === session });
    });
  });
}
