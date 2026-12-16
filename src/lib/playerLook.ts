import { firstIcon, iconId, playerIconIds, type PlayerIconId } from "./playerIcons";
import { TEAM_COLORS, profileTeamColor } from "./teamColors";

/** What a player or a team looks like in a game: the colour and the icon of its record. */
export interface PlayerLook { color: string; icon?: PlayerIconId }

export function profileLook(profile: { avatar: string; icons?: readonly string[] | null }): PlayerLook {
  return { color: profileTeamColor(profile.avatar), icon: firstIcon(profile.icons) };
}

/**
 * The look to start a game with: the preferred one (the profile's), except for what another
 * player or team in that game already holds. A taken colour or icon becomes the first free one.
 * When all ten colours are gone the preferred one is shared.
 */
export function assignLook(preferred: PlayerLook, others: readonly { color?: string; icon?: string }[]): PlayerLook {
  const colors = new Set(others.map(other => other.color));
  const icons = new Set(others.map(other => iconId(other.icon)));
  return {
    color: colors.has(preferred.color) ? TEAM_COLORS.find(color => !colors.has(color)) ?? preferred.color : preferred.color,
    icon: preferred.icon && icons.has(preferred.icon) ? playerIconIds.find(id => !icons.has(id)) : preferred.icon,
  };
}
