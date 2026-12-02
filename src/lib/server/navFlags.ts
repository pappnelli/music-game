import type { NavFlags } from "@/lib/notificationTypes";
import { duelsEnabled, friendsEnabled } from "./friends";

/** Which top-level destinations exist, from the same environment switches the pages use. */
export function navFlags(): NavFlags {
  const profiles = process.env.ENABLE_PLAYER_PROFILES !== "false";
  return {
    profiles,
    decks: process.env.ENABLE_DECK_IMPORT !== "false" || profiles,
    friends: friendsEnabled(),
    duels: duelsEnabled(),
    rooms: process.env.ENABLE_PARTY_ROOMS !== "false",
  };
}
