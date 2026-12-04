"use client";

import { useEffect } from "react";
import { tvModeOn, useSettings } from "@/lib/settings";

/** Mirrors the reduced-motion and TV mode preferences onto <html>, where globals.css picks them up. */
export default function SettingsSync() {
  const settings = useSettings();
  const { reduceMotion } = settings;
  const tv = tvModeOn(settings);
  useEffect(() => {
    document.documentElement.toggleAttribute("data-reduce-motion", reduceMotion);
  }, [reduceMotion]);
  useEffect(() => {
    document.documentElement.toggleAttribute("data-tv", tv);
  }, [tv]);
  return null;
}
