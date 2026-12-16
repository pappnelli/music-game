import {
  Bird, Cat, Cherry, Crown, Disc3, Drum, Flame, Flower, Flower2, Guitar, Headphones, Heart,
  Mic, Moon, Music, Music4, PartyPopper, PawPrint, Piano, Rabbit, Radio, Rainbow, Sparkles, Star,
  type LucideIcon,
} from "lucide-react";
import { msg } from "@/lib/i18n/core";

/** The icons a player or a team can put on its record. `emoji` is what the choice was stored as before. */
export const playerIcons = {
  guitar: { Icon: Guitar, label: msg("Gitár"), emoji: "🎸" },
  mic: { Icon: Mic, label: msg("Mikrofon"), emoji: "🎤" },
  headphones: { Icon: Headphones, label: msg("Fejhallgató"), emoji: "🎧" },
  piano: { Icon: Piano, label: msg("Zongora"), emoji: "🎹" },
  drum: { Icon: Drum, label: msg("Dob"), emoji: "🥁" },
  music: { Icon: Music, label: msg("Hangjegy"), emoji: "🎺" },
  melody: { Icon: Music4, label: msg("Dallam"), emoji: "🎻" },
  party: { Icon: PartyPopper, label: msg("Buli"), emoji: "🪩" },
  record: { Icon: Disc3, label: msg("Lemez"), emoji: "💿" },
  radio: { Icon: Radio, label: msg("Rádió"), emoji: "📻" },
  tulip: { Icon: Flower2, label: msg("Tulipán"), emoji: "🌷" },
  flower: { Icon: Flower, label: msg("Virág"), emoji: "🌸" },
  bird: { Icon: Bird, label: msg("Madár"), emoji: "🦋" },
  moon: { Icon: Moon, label: msg("Hold"), emoji: "🌙" },
  star: { Icon: Star, label: msg("Csillag"), emoji: "⭐" },
  sparkles: { Icon: Sparkles, label: msg("Szikrák"), emoji: "✨" },
  flame: { Icon: Flame, label: msg("Láng"), emoji: "🔥" },
  heart: { Icon: Heart, label: msg("Szív"), emoji: "💖" },
  rainbow: { Icon: Rainbow, label: msg("Szivárvány"), emoji: "🌈" },
  cherry: { Icon: Cherry, label: msg("Cseresznye"), emoji: "🍓" },
  cat: { Icon: Cat, label: msg("Cica"), emoji: "🐱" },
  rabbit: { Icon: Rabbit, label: msg("Nyuszi"), emoji: "🦊" },
  paw: { Icon: PawPrint, label: msg("Mancs"), emoji: "🐼" },
  crown: { Icon: Crown, label: msg("Korona"), emoji: "🦄" },
} satisfies Record<string, { Icon: LucideIcon; label: string; emoji: string }>;

export type PlayerIconId = keyof typeof playerIcons;
export const playerIconIds = Object.keys(playerIcons) as PlayerIconId[];

const fromEmoji = new Map(playerIconIds.map(id => [playerIcons[id].emoji, id]));

/** A stored icon as an id: ids pass through, emoji saved before the icons existed are translated. */
export function iconId(value: unknown): PlayerIconId | undefined {
  if (typeof value !== "string") return undefined;
  return Object.hasOwn(playerIcons, value) ? value as PlayerIconId : fromEmoji.get(value);
}

/** The one icon of a profile: the first stored value that still means something. */
export function firstIcon(values: readonly string[] | null | undefined): PlayerIconId | undefined {
  for (const value of values ?? []) {
    const id = iconId(value);
    if (id) return id;
  }
  return undefined;
}
