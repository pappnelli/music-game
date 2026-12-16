"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useStandalone } from "./device";

// Chromium fires `beforeinstallprompt` once, early in the page's life. This module captures it as
// soon as it is first imported (the shell and the home page import it), so a later click can use it.

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISSED_KEY = "music-game:install-dismissed";
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(listener => listener());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault(); // keep Chrome's mini-infobar away; the app offers it at a calmer moment
    deferred = event as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    emit();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function isIos() {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

export type InstallMode = "prompt" | "ios" | null;

/**
 * What the install offer should show: `"prompt"` (Android/desktop Chromium can install with one
 * click), `"ios"` (Safari needs the Share -> Add to Home Screen steps) or `null` (installed,
 * dismissed earlier, or the browser cannot install).
 */
export function useInstallOffer(ignoreDismissed = false) {
  const canPrompt = useSyncExternalStore(subscribe, () => deferred !== null, () => false);
  const standalone = useStandalone();
  const [dismissed, setDismissed] = useState(true);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    // Read browser-only state after hydration so server and client markup agree.
    queueMicrotask(() => {
      setDismissed(localStorage.getItem(DISMISSED_KEY) === "1");
      setIos(isIos());
    });
  }, []);

  const mode: InstallMode = standalone || (dismissed && !ignoreDismissed) ? null : canPrompt ? "prompt" : ios ? "ios" : null;

  const install = useCallback(async () => {
    if (!deferred) return;
    const event = deferred;
    deferred = null;
    emit();
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === "dismissed") {
      localStorage.setItem(DISMISSED_KEY, "1");
      setDismissed(true);
    }
  }, []);

  const dismiss = useCallback(() => {
    localStorage.setItem(DISMISSED_KEY, "1");
    setDismissed(true);
  }, []);

  return { mode, install, dismiss };
}
