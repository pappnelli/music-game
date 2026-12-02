"use client";

import { useEffect } from "react";
import { useSettings } from "@/lib/settings";

/** Mirrors the reduced-motion preference onto <html>, where globals.css picks it up. */
export default function SettingsSync() {
  const { reduceMotion } = useSettings();
  useEffect(() => {
    document.documentElement.toggleAttribute("data-reduce-motion", reduceMotion);
  }, [reduceMotion]);
  return null;
}
