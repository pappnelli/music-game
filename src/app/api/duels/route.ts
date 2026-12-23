import { after, type NextRequest } from "next/server";
import { db } from "@/db";
import { duelsEnabled } from "@/lib/server/friends";
import { duelAction, duelId, listDuels, notifyDuel, playDuel, prepareDuel, rematchDuel, viewDuel } from "@/lib/server/musicDuel";
import { limit } from "@/lib/server/playerAuth";
import { identity, playerRequest, PlayerError, reply, requirePlayer } from "@/lib/server/playerRequest";
import { msg } from "@/lib/i18n/core";
import { requestT } from "@/lib/i18n/server";
import { pushToPlayer } from "@/lib/server/push";

function requireDuels(request: NextRequest) {
  if (!duelsEnabled()) throw new PlayerError(404, msg("A Zenepárbaj jelenleg nem érhető el."));
}

export function GET(request: NextRequest) {
  return playerRequest(request, async () => {
    requireDuels(request);
    const id = request.nextUrl.searchParams.get("id");
    return db.transaction(async tx => {
      const player = requirePlayer(await identity(tx, request));
      return reply(id === null ? await listDuels(tx, player) : await viewDuel(tx, player, duelId.parse(id), requestT(request)));
    });
  });
}

export function POST(request: NextRequest) {
  return playerRequest(request, async () => {
    requireDuels(request);
    const action = duelAction.parse(await request.json());
    if (action.action !== "create" && action.action !== "rematch") {
      return db.transaction(async tx => {
        const player = requirePlayer(await identity(tx, request));
        return reply(action.action === "options"
          ? await prepareDuel(tx, player, action)
          : await playDuel(tx, player, action));
      });
    }
    const { player, result } = await db.transaction(async tx => {
      const player = requirePlayer(await identity(tx, request));
      return { player, result: action.action === "rematch" ? await rematchDuel(tx, player, action.id) : await prepareDuel(tx, player, action) };
    });
    // Notifications run after the duel is committed. Past five per opponent in 15 minutes they are skipped.
    if ("recipient" in result && result.recipient) {
      const { delivery, recipient } = result;
      if (delivery) await limit(`duel-mail:${player}:${recipient}`, 5).then(() => notifyDuel(delivery))
        .catch(() => console.warn("The duel notification e-mail was skipped."));
      after(() => limit(`duel-push:${player}:${recipient}`, 5).then(() => pushToPlayer(recipient)).catch(() => {}));
    }
    return reply("duel" in result ? result.duel : result);
  });
}
