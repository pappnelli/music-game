"use client";
import { useEffect } from "react";
import { privateKey, profileChange } from "@/lib/playerClient";

export default function ProfileBoundary() {
  useEffect(() => {
    function changed(e: StorageEvent) {
      if (e.key === profileChange) {
        sessionStorage.removeItem(privateKey("party"));
        sessionStorage.removeItem(privateKey("solo"));
        location.reload();
      }
    }
    function restored(e: PageTransitionEvent) { if (e.persisted) location.reload(); }
    window.addEventListener("storage", changed);
    window.addEventListener("pageshow", restored);
    return () => { window.removeEventListener("storage", changed); window.removeEventListener("pageshow", restored); };
  }, []);
  return null;
}
