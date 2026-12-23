import { CSSProperties } from "react";
import { iconId, playerIcons } from "@/lib/playerIcons";
import { cn } from "@/lib/utils";

interface DiscProps {
  /** Diameter in px. */
  size: number;
  /** Whether the light on the vinyl turns. The rim and shadow never do. */
  spin?: boolean;
  spinDuration?: string;
  /** The two label tones. Defaults to the app's primary/secondary pair. */
  colorA?: string;
  colorB?: string;
  /** Full box-shadow override. Defaults to the hard press shadow. */
  shadow?: string;
  /** A player icon id (or a legacy emoji) shown on the record label. */
  icon?: string | null;
  className?: string;
}

/** Three wide, soft grooves: fine rings blur into mud from a distance. */
const vinyl: CSSProperties = {
  backgroundImage: "radial-gradient(circle closest-side, #4a2170 0 52%, #6a35a0 52% 60%, #4a2170 60% 74%, #6a35a0 74% 82%, #4a2170 82% 93%, #b978e8 93%)",
};

/** The light on the surface; it is what makes the spin visible. */
const sheen = "conic-gradient(from 20deg, rgba(255,190,235,0), rgba(255,190,235,.34) 40deg, rgba(255,190,235,0) 90deg, rgba(150,220,255,0) 180deg, rgba(150,220,255,.3) 220deg, rgba(150,220,255,0) 270deg)";

const labelColor = (colorA: string, colorB: string) =>
  `linear-gradient(150deg, color-mix(in oklch, ${colorA}, #fde6f6 35%), ${colorB})`;

/** The record label: the disc's own colours with a spindle hole. */
function DiscLabel({ colorA, colorB, icon }: { colorA: string; colorB: string; icon?: string | null }) {
  const id = iconId(icon);
  if (id) return <IconLabel id={id} color={colorA} />;
  return (
    <span className="absolute inset-[27%] z-1 flex items-center justify-center rounded-full" style={{ background: labelColor(colorA, colorB) }}>
      <span className="size-[22%] rounded-full bg-[#4a2170]" />
    </span>
  );
}

/** The label of a record that carries an icon: wider and cream, so the icon stays readable on a small
 * disc, with the colour as its ring. Sized in percent, so it fits any square it is put in. */
function IconLabel({ id, color }: { id: keyof typeof playerIcons; color: string }) {
  const { Icon } = playerIcons[id];
  return (
    <span aria-hidden className="absolute inset-[17%] z-1 flex items-center justify-center rounded-full border-3 bg-[#fde6f6] text-candy-ink" style={{ borderColor: color }}>
      <Icon className="size-[72%]" strokeWidth={2.4} />
    </span>
  );
}

/** A player's or team's record filling its (relative, square) parent: what a token with an icon is made of. */
export function DiscFace({ color, icon }: { color: string | undefined; icon: keyof typeof playerIcons }) {
  const base = color ?? "var(--muted-foreground)";
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      <span className="absolute inset-0" style={vinyl} />
      <span className="absolute inset-0" style={{ backgroundImage: sheen }} />
      <IconLabel id={icon} color={base} />
    </span>
  );
}

/**
 * The app's one identity motif: a plum vinyl with three wide grooves, light sliding over it, a light
 * rim that lifts it off the background and a big label in the owner's colour.
 *
 * The outer element carries the rim and the box-shadow and is never itself animated. When `spin` is
 * set, only the light turns, so the "lit from above" shadow stays fixed -- same as a real record.
 */
export default function Disc({
  size,
  spin = false,
  spinDuration = "6s",
  colorA = "var(--primary)",
  colorB = "var(--secondary)",
  shadow,
  icon,
  className,
}: DiscProps) {
  const outerStyle: CSSProperties = {
    ...vinyl,
    width: size,
    height: size,
    boxShadow: shadow ?? `0 ${Math.max(3, Math.round(size / 18))}px 0 0 var(--shadow-deep)`,
  };

  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-rim", className)}
      style={outerStyle}
    >
      <span
        className="disc-face absolute inset-0 rounded-full"
        style={{ backgroundImage: sheen, animation: spin ? `spin ${spinDuration} linear infinite` : undefined }}
      />
      <DiscLabel colorA={colorA} colorB={colorB} icon={icon} />
    </span>
  );
}

interface TeamDiscProps {
  team: { name?: string; color?: string; icon?: string } | undefined;
  size: number;
  className?: string;
}

/**
 * Team identity, everywhere: the Setup team list, the Teams status panel, "who called it right",
 * Final standings and the winner card all use this same disc, with its
 * label in the team's own color. The diagonally-split Token is reserved for the
 * actionable pieces (the mystery card and steal token), not for identity.
 */
export function TeamDisc({ team, size, className }: TeamDiscProps) {
  const color = team?.color ?? "var(--muted-foreground)";
  return (
    <Disc
      size={size}
      colorA={color}
      colorB={`color-mix(in oklch, ${color}, black 25%)`}
      icon={team?.icon}
      className={className}
    />
  );
}
