"use client";

import { useEffect } from "react";
import { shortcutFor, togglePlaybackEvent } from "@/lib/shortcuts";

const typing = "input, textarea, select, [contenteditable]:not([contenteditable='false'])";
const openDialog = "[role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox']";
const control = "button, a[href], summary, [role='button'], [role='switch'], [role='checkbox'], [tabindex]";

/** Keyboard shortcuts of the party screen. Inactive while typing, in an open dialog or while `paused`. */
export function useGameShortcuts({ paused, onHelp }: { paused: boolean; onHelp: () => void }) {
  useEffect(() => {
    if (paused) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const action = shortcutFor(event.key);
      if (!action) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest(typing) || document.querySelector(openDialog)) return;
      // Keyboard users keep the native behaviour of Space/Enter on the control they tabbed to. A
      // control that merely kept focus after a mouse click does not swallow the shortcut.
      const focused = target?.closest<HTMLElement>(control);
      if ((action === "play" || action === "reveal") && focused?.matches(":focus-visible")) return;

      if (action === "help") {
        event.preventDefault();
        onHelp();
        return;
      }
      if (action === "play") {
        event.preventDefault();
        focused?.blur();
        window.dispatchEvent(new Event(togglePlaybackEvent));
        return;
      }
      const button = document.querySelector<HTMLButtonElement>(`button[data-shortcut="${action}"]`);
      if (!button) return;
      event.preventDefault();
      focused?.blur();
      button.click(); // a disabled button ignores this
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paused, onHelp]);
}
