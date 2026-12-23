import type { CSSProperties } from "react";
import { Team } from "./store/setupSlice";

export const TEAM_COLORS = [
  "var(--team-red)",
  "var(--team-blue)",
  "var(--team-green)",
  "var(--team-yellow)",
  "var(--team-purple)",
  "var(--team-orange)",
  "var(--team-pink)",
  "var(--team-cyan)",
  "var(--team-lime)",
  "var(--team-white)",
];

export function getUniqueTeamColor(existingTeams: Team[]) {
  const usedColors = existingTeams.map((t) => t.color);
  const available = TEAM_COLORS.filter((c) => !usedColors.includes(c));

  // Ha minden szín foglalt, használj véletlent a készletből
  if (available.length === 0) {
    return TEAM_COLORS[Math.floor(Math.random() * TEAM_COLORS.length)];
  }

  return available[Math.floor(Math.random() * available.length)];
}

/**
 * Sticker-outline text treatment for a team name: bold, upright, filled with the team's own
 * color, with a light cream text-stroke so it pops off any background like a sticker -- no
 * blurred glow. Shared across every place a team name is rendered so the look stays consistent.
 */
export function teamNameGlowStyle(color: string | undefined): CSSProperties {
  if (!color) return {};

  return {
    color: `color-mix(in oklab, ${color}, #000 var(--team-name-shade, 0%))`,
    WebkitTextStroke: "1.2px var(--app-black)",
    paintOrder: "stroke fill",
    filter: `drop-shadow(0 1px 0 rgb(from ${color} r g b / 0.5))`,
  };
}

export const TEAM_NAME_CLASS = "font-black tracking-tight not-italic";

/** Up to 4 initials for a team's disc/token label, e.g. "The Vinyl Vixens" -> "TVV". */
export function getTeamInitials(name: string | undefined) {
  return (name ?? "")
    .split(" ")
    .map((word) => word.charAt(0))
    .filter((char) => char === char.toUpperCase() && char !== "")
    .join("")
    .slice(0, 4);
}

/** The same palette as profile (cassette) colours: what `players.avatar` stores. */
export const profileColors = [
  "team-red", "team-blue", "team-green", "team-yellow", "team-purple",
  "team-orange", "team-pink", "team-cyan", "team-lime", "team-white",
] as const;

/** Profiles saved before the palette was shared hold a theme colour. */
const legacyProfileColors: Record<string, (typeof profileColors)[number]> = {
  primary: "team-pink", secondary: "team-purple", accent: "team-cyan",
};

/** A stored profile colour as a team colour (`var(--team-…)`), ready to put on a team or a token. */
export function profileTeamColor(avatar: string | null | undefined) {
  const color = `var(--${legacyProfileColors[avatar ?? ""] ?? avatar})`;
  return TEAM_COLORS.includes(color) ? color : "var(--team-pink)";
}
