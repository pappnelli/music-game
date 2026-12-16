import Disc from "@/components/Disc";
import { firstIcon } from "@/lib/playerIcons";
import type { PlayerProfile } from "@/lib/playerTypes";
import { profileTeamColor } from "@/lib/teamColors";

/** A player's picture: the record in their colour, with their chosen icon on the label. */
export default function PlayerAvatar({ size, color, icons = [], spin }: {
  size: number;
  color: PlayerProfile["avatar"];
  icons?: readonly string[];
  spin?: boolean;
}) {
  const value = profileTeamColor(color);
  return (
    <Disc size={size} colorA={value} colorB={`color-mix(in oklch, ${value}, black 25%)`}
      icon={firstIcon(icons)} spin={spin} spinDuration="12s" />
  );
}
