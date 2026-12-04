import type { PlayerProfile } from "./playerTypes";

export interface PlayerNotifications {
  profile: Pick<PlayerProfile, "name" | "avatar" | "icons"> | null;
  /** Incoming friend requests still waiting for an answer. */
  friendRequests: number;
  /** Music Duels this player has not submitted yet. */
  duels: number;
}

/** Feature flags the app shell needs to decide which destinations exist. Read on the server. */
export interface NavFlags {
  profiles: boolean;
  decks: boolean;
  friends: boolean;
  duels: boolean;
  rooms: boolean;
}
