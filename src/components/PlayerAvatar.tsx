import Disc from "@/components/Disc";
import type { PlayerProfile } from "@/lib/playerTypes";

/** Below this diameter only the first icon is readable. */
const allIconsFrom = 40;

/** A player's picture: the disc in their colour, with their chosen icons on the record label. */
export default function PlayerAvatar({ size, color, icons = [], spin }: {
  size: number;
  color: PlayerProfile["avatar"];
  icons?: readonly string[];
  spin?: boolean;
}) {
  const shown = size < allIconsFrom ? icons.slice(0, 1) : icons;
  const disc = <Disc size={size} colorA={`var(--${color})`} spin={spin} spinDuration="12s" />;
  if (!shown.length) return disc;
  const badge = Math.round(size * 0.72);
  return (
    <span className="relative inline-flex shrink-0" aria-hidden>
      {disc}
      {/* The icons stay upright while the record turns under them. */}
      <span className="absolute top-1/2 left-1/2 z-1 flex -translate-1/2 flex-wrap content-center items-center justify-center rounded-full bg-[#fdf6ff] leading-none"
        style={{ width: badge, height: badge, fontSize: Math.round(badge * [0.62, 0.4, 0.34][shown.length - 1]) }}>
        {shown.map(icon => <span key={icon}>{icon}</span>)}
      </span>
    </span>
  );
}
