import { Team } from "@/lib/store/gameSlice";
import { Team as setupTeam } from "@/lib/store/setupSlice";
import { DiscFace } from "@/components/Disc";
import { iconId } from "@/lib/playerIcons";
import { getTeamInitials } from "@/lib/teamColors";
import { cn } from "@/lib/utils";
import { useDraggable } from "@dnd-kit/core";
import { Zap } from "lucide-react";
import { useRef } from "react";

/** Below this many px of pointer movement between down and up, a gesture counts as a click
 * rather than a drag. Real clicks routinely drift a few px (trackpad, touch, an imprecise
 * mouse) -- dnd-kit's own sensor can briefly activate-and-revert a "drag" for that same
 * movement and, once activated, explicitly swallows the resulting native click event. Deciding
 * "was this a click" ourselves from raw pointer coordinates sidesteps that entirely instead of
 * depending on the native click event surviving. */
const CLICK_DISTANCE_THRESHOLD = 8;

/** A team as a token draws it. With an `icon` (a player icon id) the token is that player's record. */
export type TokenTeam = (Team | setupTeam) & { icon?: string };

interface TokenProps {
  team: TokenTeam | { id: string; name: string; color: string; icon?: string } | undefined;
  className?: string | null;
  type?: string | null;
  size?: "sm" | "default" | "lg";
  /** Shrinks the draggable guessing-card / steal-token variants for tight list contexts (e.g. the teams list). */
  compact?: boolean;
  /** Click-to-place alternative to dragging -- arms/disarms this token or card. */
  onClick?: () => void;
  /** Visually "armed" and waiting for a slot click. */
  isSelected?: boolean;
}

const BADGE_SIZES = {
  sm: "size-7 text-xs",
  default: "size-10 text-xs",
  lg: "size-16 text-lg",
} as const;

/** The diagonally-split team-colored surface shared by every token variant -- light half / dark
 * half of the team's own color, split corner to corner, same 135deg language as the disc's highlight. */
function tokenSplit(color: string | undefined) {
  return `conic-gradient(from 135deg, color-mix(in oklch, ${color}, white 35%) 0deg 180deg, color-mix(in oklch, ${color}, black 25%) 180deg 360deg)`;
}

const MYSTERY = "rounded-lg border-2 border-rim bg-candy text-candy-ink shadow-press-md";

export default function Token({ team, className, type, size = "default", compact = true, onClick, isSelected = false }: TokenProps) {
  const { color, id: teamId, name: teamName } = team ?? {};
  const icon = iconId(team && "icon" in team ? team.icon : undefined);

  const isGuessingCard = type === "guessing-card" || type === "timeline-guessing-card";
  const isStealToken = type === "token" || type === "timeline-token";
  const draggableId = `${type ?? ""}-${teamId}`;

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: draggableId,
    data: {
      title: type ?? "",
      type: isGuessingCard ? "guessing-card" : "token",
      teamId,
    },
  });

  const pointerDownAt = useRef<{ x: number; y: number } | null>(null);

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    listeners?.onPointerDown?.(event);
    pointerDownAt.current = { x: event.clientX, y: event.clientY };
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>, clickHandler?: () => void) {
    const start = pointerDownAt.current;
    pointerDownAt.current = null;
    if (!clickHandler || !start) return;

    const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    if (distance >= CLICK_DISTANCE_THRESHOLD) return;
    // Picking up re-renders before the browser sends this gesture's click, which would otherwise
    // reach the timeline as a tap on a place and put the piece straight back down.
    const swallow = (click: Event) => { click.stopPropagation(); };
    document.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => document.removeEventListener("click", swallow, true), 400);
    document.addEventListener("pointerdown", () => document.removeEventListener("click", swallow, true), { capture: true, once: true });
    clickHandler();
  }

  const style: React.CSSProperties | undefined = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
        zIndex: 50,
      }
    : undefined;

  const initials = getTeamInitials(teamName) || "?";

  // Static, non-draggable team badge -- a diagonally-split disc in the team's color
  if (!type) {
    return (
      <div
        className={cn(
          "group/badge relative flex shrink-0 items-center justify-center rounded-full text-[#fde6f6]",
          BADGE_SIZES[size],
          className,
        )}
        style={
          {
            background: tokenSplit(color),
            boxShadow: `0 0 0 2px var(--card), 0 3px 0 0 color-mix(in oklch, ${color}, black 35%)`,
          } as React.CSSProperties
        }
        title={teamName}
      >
        {icon ? <DiscFace color={color} icon={icon} />
          : <span className="font-black tracking-wide uppercase drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">{initials}</span>}
      </div>
    );
  }

  // Draggable "mystery track" card and draggable "steal" token -- one shared design language
  // (shape, size, diagonal split, float) so the pair reads as a matched set. The only
  // difference is the corner badge: a question mark for the mystery card, a bolt for the steal token.
  if (isGuessingCard || isStealToken) {
    // Click-to-place is an alternative to dragging for both the mystery card and steal tokens.
    const isClickable = (isStealToken || isGuessingCard) && !!onClick;

    // "Picked up" -- an actual drag in progress, or picked up with a click. The copy under the
    // pointer is the piece then, and the spot it came from is empty.
    const isHollow = isDragging || isSelected;

    return (
      <div
        ref={setNodeRef}
        {...listeners}
        {...attributes}
        data-token-ui=""
        onPointerDown={handlePointerDown}
        onPointerUp={(event) => handlePointerUp(event, isClickable ? onClick : undefined)}
        onClick={(event) => {
          // The actual click-to-place logic already ran from onPointerUp above -- this only
          // stops a stray native click bubbling up to an ancestor (e.g. the timeline slot this
          // token sits in), which would otherwise be misread as a slot click.
          if (isClickable) event.stopPropagation();
        }}
        role={isClickable ? "button" : undefined}
        tabIndex={isClickable ? 0 : undefined}
        onKeyDown={
          isClickable
            ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onClick?.();
                }
              }
            : undefined
        }
        aria-pressed={isClickable ? isSelected : undefined}
        style={
          {
            ...style,
            ...(!isGuessingCard && { background: tokenSplit(color), boxShadow: "0 0 0 2px var(--card), 0 5px 0 0 rgba(20,10,43,0.35)" }),
          } as React.CSSProperties
        }
        className={cn(
          "group/token relative flex shrink-0 cursor-grab touch-none flex-col items-center justify-center border-2 border-[#fde6f6]/40 text-[#fde6f6] transition-[color,background-color,border-color,box-shadow,opacity,translate,scale,rotate] active:cursor-grabbing active:shadow-none active:translate-y-1.5",
          icon && !isGuessingCard ? "rounded-full" : "rounded-lg",
          compact ? "size-12 sm:size-14" : "size-16 sm:size-18",
          !isHollow && "animate-float",
          isDragging && "z-10 scale-105 rotate-3",
          isSelected && "z-20 scale-105",
          isHollow && "opacity-0",
          isGuessingCard && cn(MYSTERY, compact ? "h-14 sm:h-16" : "h-20 sm:h-22"),
          className,
        )}
        title={teamName}
      >
        {isGuessingCard ? <span aria-hidden className="text-2xl font-black">?</span> : <>
          {icon ? <DiscFace color={color} icon={icon} /> : (
            <span className="relative text-xs font-black tracking-wide uppercase drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">{initials}</span>
          )}
          <span
            aria-hidden
            className={cn(
              "absolute z-2 flex items-center justify-center rounded-full border-2 border-[#fde6f6]/70 bg-secondary text-secondary-foreground shadow-press-xs shadow-black/25",
              compact ? "-top-1 -right-1 size-4" : "-top-1.5 -right-1.5 size-5",
              !isHollow && "animate-wiggle [--anim-duration:1.4s]",
            )}
          >
            <Zap className={cn("fill-current", compact ? "size-2.5" : "size-3")} strokeWidth={2.5} />
          </span>
        </>}
      </div>
    );
  }

  return null;
}

interface TokenGhostProps {
  team: TokenProps["team"];
  type: "token" | "guessing-card";
  compact?: boolean;
}

/** Non-interactive visual copy of a token/card, used as the floating "held under the cursor"
 * preview during click-to-place -- the two-click alternative to actually dragging. Deliberately
 * skips useDraggable entirely (it's a picture, not a drop target or a second draggable source
 * fighting the real one over the same id) and skips all the click/pointer wiring above. */
export function TokenGhost({ team, type, compact = true }: TokenGhostProps) {
  const { color, name: teamName } = team ?? {};
  const icon = iconId(team?.icon);
  const initials = getTeamInitials(teamName) || "?";
  const box = compact ? "size-12 sm:size-14" : "size-16 sm:size-18";

  if (type === "guessing-card") {
    return (
      <div className={cn("flex shrink-0 items-center justify-center text-2xl font-black", MYSTERY, box, compact ? "h-14 sm:h-16" : "h-20 sm:h-22")}>?</div>
    );
  }

  return (
    <div
      style={{ background: tokenSplit(color), boxShadow: "0 0 0 2px var(--card), 0 5px 0 0 rgba(20,10,43,0.35)" }}
      className={cn("relative flex shrink-0 flex-col items-center justify-center border-2 border-[#fde6f6]/40 text-[#fde6f6]", icon ? "rounded-full" : "rounded-lg", box)}
    >
      {icon ? <DiscFace color={color} icon={icon} />
        : <span className="relative text-xs font-black tracking-wide uppercase drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">{initials}</span>}

      <span
        aria-hidden
        className={cn(
          "absolute z-2 flex items-center justify-center rounded-full border-2 border-[#fde6f6]/70 bg-secondary text-secondary-foreground shadow-press-xs shadow-black/25",
          compact ? "-top-1 -right-1 size-4" : "-top-1.5 -right-1.5 size-5",
        )}
      >
        <Zap className={cn("fill-current", compact ? "size-2.5" : "size-3")} strokeWidth={2.5} />
      </span>
    </div>
  );
}
