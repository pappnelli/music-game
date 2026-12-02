"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { playerApi } from "@/lib/playerClient";
import { setProfileSync } from "@/lib/profileSyncState";
import { updateSettings, useSettings } from "@/lib/settings";
import { serializeSettings, type ProfileSettings, type ProfileSettingsReply } from "@/lib/settingsSchema";

/** Holds the profile id while a change has not reached the server yet (offline, closed tab). */
export const unsavedSettingsKey = "music-game:settings:unsaved";

function readUnsaved() {
  try { return localStorage.getItem(unsavedSettingsKey); } catch { return null; }
}
function markUnsaved(player: string | null) {
  try {
    if (player) localStorage.setItem(unsavedSettingsKey, player);
    else localStorage.removeItem(unsavedSettingsKey);
  } catch { /* storage blocked */ }
}

/**
 * Keeps the device settings and the signed-in profile together. The profile wins when a page opens
 * or comes back to the front; a change made here is saved to it shortly after. A change that could
 * not be saved is kept and sent again, instead of being overwritten by the older profile copy.
 */
const never = () => () => {};

export default function ProfileSettingsSync() {
  const settings = useSettings();
  const { theme, setTheme } = useTheme();
  const current = theme === "light" || theme === "dark" || theme === "system"
    ? serializeSettings({ ...settings, theme }) : null;

  const latest = useRef(current);
  const player = useRef<string | null>(null);
  /** What the profile holds, as far as this tab knows. */
  const stored = useRef<string | null>(null);
  const pull = useRef<() => void>(() => {});
  const push = useRef<() => void>(() => {});

  useEffect(() => {
    let active = true;
    let pulling = false;
    let saving = Promise.resolve();

    function save() {
      saving = saving.then(async () => {
        const owner = player.current;
        const value = latest.current;
        if (!active || !owner || !value) return;
        if (value === stored.current) {
          setProfileSync("saved");
          return markUnsaved(null);
        }
        try {
          await playerApi("player/settings", { player: owner, settings: JSON.parse(value) as ProfileSettings });
          stored.current = value;
          if (latest.current === value) markUnsaved(null);
          setProfileSync("saved");
        } catch {
          setProfileSync("error");
        }
      });
    }

    async function load() {
      if (pulling) return;
      pulling = true;
      const before = latest.current;
      try {
        const reply = await playerApi<ProfileSettingsReply>("player/settings");
        if (!active) return;
        player.current = reply.player;
        if (!reply.player) {
          setProfileSync("guest");
          return;
        }
        stored.current = reply.settings && serializeSettings(reply.settings);
        // Push instead of pull: nothing saved yet, an unsent change, or one made while loading.
        if (!reply.settings || readUnsaved() === reply.player || latest.current !== before) {
          save();
          return;
        }
        const { theme: savedTheme, ...device } = reply.settings;
        latest.current = stored.current;
        updateSettings(device);
        setTheme(savedTheme);
        markUnsaved(null);
        setProfileSync("saved");
      } catch {
        // Signed-out state is unknown here; the settings keep working on this device.
        if (active && player.current) setProfileSync("error");
      } finally {
        pulling = false;
      }
    }

    pull.current = () => void load();
    push.current = save;
    const visible = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("online", visible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("online", visible);
    };
  }, [setTheme]);

  useEffect(() => {
    latest.current = current;
    if (!current || !player.current) return;
    // Back to what the profile holds (also while a loaded copy is being applied): nothing to send.
    if (current === stored.current) return markUnsaved(null);
    markUnsaved(player.current);
    // Waits for a dragged slider to settle.
    const timer = window.setTimeout(() => push.current(), 600);
    return () => window.clearTimeout(timer);
  }, [current]);

  // The first read waits for the stored values: while hydrating, the settings are still the defaults,
  // and reading them as a change made during the load would overwrite the profile. This effect stays
  // below the one above, so `latest` is current when the load starts.
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const ready = mounted && current !== null;
  useEffect(() => {
    if (ready) pull.current();
  }, [ready]);

  return null;
}
