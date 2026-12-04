"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { motionAllowed } from "@/components/ui/motion";

const PIECES = 44;
/** A fixed scatter: the same numbers on every render, different for neighbouring pieces. */
const scatter = (index: number, seed: number) => ((index * 73 + seed * 37) % 101) / 101;

/** A short shower of little records and notes over the whole screen. Silent for reduced motion. */
export default function Confetti({ color = "var(--primary)" }: { color?: string }) {
  const [on, setOn] = useState(false);

  useEffect(() => {
    if (!motionAllowed()) return;
    const show = requestAnimationFrame(() => setOn(true));
    const hide = setTimeout(() => setOn(false), 2600);
    return () => { cancelAnimationFrame(show); clearTimeout(hide); };
  }, []);

  if (!on) return null;
  const colors = [color, "var(--primary)", color, "var(--accent)", color, "var(--secondary)"];

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-(--z-toast) overflow-hidden">
      {Array.from({ length: PIECES }, (_, i) => {
        const tint = colors[i % colors.length];
        const style = {
          left: `${scatter(i, 1) * 100}%`,
          animationDelay: `${Math.round(scatter(i, 2) * 350)}ms`,
          animationDuration: `${1400 + Math.round(scatter(i, 3) * 800)}ms`,
          "--fx-drift": `${Math.round((scatter(i, 4) - 0.5) * 16)}rem`,
          "--fx-turn": `${Math.round((scatter(i, 5) - 0.5) * 900)}deg`,
          color: tint,
        } as CSSProperties;
        return i % 3 === 0 ? (
          <span key={i} className="fx-confetti text-2xl font-black" style={style}>{i % 2 ? "♪" : "♫"}</span>
        ) : (
          <span key={i} className="fx-confetti size-3 rounded-full border-3" style={{ ...style, borderColor: tint, background: "var(--background)" }} />
        );
      })}
    </div>
  );
}
