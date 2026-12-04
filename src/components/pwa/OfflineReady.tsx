"use client";

import { useEffect } from "react";

/** Registers the service worker, which stores the offline game. Not in development: there it would
 * only get in the way of reloading. */
export default function OfflineReady() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => { /* The app works without it; only offline play is missing. */ });
  }, []);
  return null;
}
