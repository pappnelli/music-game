"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { NavFlags } from "@/lib/notificationTypes";

const NavFlagsContext = createContext<NavFlags>({ profiles: false, decks: false, friends: false, duels: false, rooms: false });

/** Hands the server-read feature flags to every client component (shell, home, menus). */
export function NavFlagsProvider({ flags, children }: { flags: NavFlags; children: ReactNode }) {
  return <NavFlagsContext.Provider value={flags}>{children}</NavFlagsContext.Provider>;
}

export const useNavFlags = () => useContext(NavFlagsContext);
