"use client";

import { useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";

const noSubscription = () => () => {};

/**
 * For a moment the whole screen turns into shades of the winner's colour, then eases back. It is a
 * pair of blend layers over the page, so fills, borders, text, cards and buttons all take the hue
 * without any component knowing about it. Plays once per mount (give it a new `key` to replay),
 * takes no input, and is off with reduced motion.
 */
export default function WinFlash({ color }: { color?: string }) {
  const client = useSyncExternalStore(noSubscription, () => true, () => false);
  if (!client) return null;
  // In the body, so no frosted or transformed ancestor can keep the effect inside itself.
  return createPortal(
    <div aria-hidden data-win-flash="" style={{ "--win": color ?? "var(--primary)" } as CSSProperties}>
      <div className="fx-win-flash fx-win-hue" />
      <div className="fx-win-flash fx-win-tint" />
    </div>,
    document.body,
  );
}
