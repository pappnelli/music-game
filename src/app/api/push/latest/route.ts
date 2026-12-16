import { NextRequest } from "next/server";
import { db } from "@/db";
import { msg, translate } from "@/lib/i18n/core";
import { requestLocale } from "@/lib/i18n/server";
import { duelsEnabled, friendsEnabled, listFriends } from "@/lib/server/friends";
import { listDuels } from "@/lib/server/musicDuel";
import { roomInvitations } from "@/lib/server/partyRoom";
import { identity, playerRequest, reply, hasPlayerSession } from "@/lib/server/playerRequest";

/**
 * The text of a notification, asked by the service worker when a data-less push arrives. It names
 * no other player, because it can appear on a locked screen.
 */
export function GET(request: NextRequest) {
  const locale = requestLocale(request);
  const notice = (body: string, url: string) => reply({ notice: { title: "Music Game", body: translate(locale, body), url } });
  const generic = () => notice(msg("Új dolog vár rád."), "/");
  if (process.env.ENABLE_PLAYER_PROFILES === "false" || !hasPlayerSession(request)) return generic();
  return playerRequest(request, () => db.transaction(async tx => {
    const player = await identity(tx, request);
    if (!player) return generic();
    const duels = duelsEnabled() ? (await listDuels(tx, player)).filter(duel => !duel.result && duel.challenge).length : 0;
    const requests = friendsEnabled() ? (await listFriends(tx, player)).incoming.length : 0;
    if (duels && requests) return notice(msg("Párbaj és barátjelölés vár rád."), "/");
    if (duels) return notice(msg("Zenepárbaj vár a tippjeidre."), "/zeneparbaj");
    if (requests) return notice(msg("Új barátjelölés vár rád."), "/baratok");
    if (process.env.ENABLE_PARTY_ROOMS !== "false" && (await roomInvitations(tx, player)).length)
      return notice(msg("Buliszoba-meghívó vár rád."), "/buliszoba");
    return generic();
  }));
}
