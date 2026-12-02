import { z } from "zod";

/** The settings a profile stores: the device preferences plus the theme. Shared by API and client. */
export const profileSettingsSchema = z.object({
  volume: z.number().int().min(0).max(100),
  haptics: z.boolean(),
  reduceMotion: z.boolean(),
  soundEffects: z.boolean(),
  theme: z.enum(["light", "dark", "system"]),
});

export type ProfileSettings = z.infer<typeof profileSettingsSchema>;

/** `player` is null for guests; `settings` is null until the profile has saved something. */
export interface ProfileSettingsReply {
  player: string | null;
  settings: ProfileSettings | null;
}

/** A stable text form, so two equal choices always compare equal (database JSON reorders keys). */
export function serializeSettings({ volume, haptics, reduceMotion, soundEffects, theme }: ProfileSettings) {
  return JSON.stringify({ volume, haptics, reduceMotion, soundEffects, theme });
}
