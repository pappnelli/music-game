import { msg } from "@/lib/i18n/core";
// Keyboard shortcuts of the party screen. Buttons opt in with a `data-shortcut` attribute, so a
// shortcut can never do more than the visible button would (a disabled button stays disabled).

export const togglePlaybackEvent = "music-game:toggle-playback";

export type ShortcutAction = "play" | "reveal" | "next" | "undo" | "help";

export const shortcutList: { keys: string; label: string }[] = [
  { keys: msg("Szóköz"), label: msg("Lejátszás / szünet") },
  { keys: "Enter", label: msg("Megfejtés felfedése") },
  { keys: "N", label: msg("Következő kör (a felfedés után)") },
  { keys: "U", label: msg("Visszavonás") },
  { keys: "?", label: msg("Billentyűparancsok") },
];

export function shortcutFor(key: string): ShortcutAction | null {
  if (key === " ") return "play";
  if (key === "Enter") return "reveal";
  if (key === "?") return "help";
  const letter = key.toLowerCase();
  return letter === "n" ? "next" : letter === "u" ? "undo" : null;
}
