"use client";

import type { ReactNode } from "react";
import { LazyMotion, MotionConfig } from "motion/react";
import { useSettings } from "@/lib/settings";

// The features are loaded on demand, so pages stay light until something actually moves.
const features = () => import("motion/react").then((module) => module.domMax);

/** The spring every moving indicator shares. Critically damped: a row that overshot the end of its
 * list would make the list scrollable for a moment. */
export const spring = { type: "spring", stiffness: 500, damping: 45 } as const;

export function MotionProvider({ children }: { children: ReactNode }) {
  const { reduceMotion } = useSettings();
  return (
    <LazyMotion features={features} strict>
      <MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>{children}</MotionConfig>
    </LazyMotion>
  );
}

/** For the few animations driven from script (Web Animations API). */
export function motionAllowed() {
  return !document.documentElement.hasAttribute("data-reduce-motion")
    && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
