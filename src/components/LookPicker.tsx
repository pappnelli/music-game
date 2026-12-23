"use client";

import { colorNames } from "@/app/buliszoba/roomColors";
import Disc from "@/components/Disc";
import { Label } from "@/components/ui/label";
import { useT } from "@/lib/i18n/client";
import type { PlayerLook } from "@/lib/playerLook";
import { playerIconIds, playerIcons } from "@/lib/playerIcons";
import { TEAM_COLORS } from "@/lib/teamColors";
import { cn } from "@/lib/utils";
import { useId } from "react";

/**
 * Colour and icon of a player's or a team's record. The same picker serves the profile and the
 * game setups; what `others` already hold is shown but cannot be chosen.
 */
export default function LookPicker({ value, onChange, others = [], colorLabel }: {
  value: PlayerLook;
  onChange: (look: PlayerLook) => void;
  others?: readonly { color?: string; icon?: string }[];
  colorLabel?: string;
}) {
  const tx = useT();
  const id = useId();
  const usedColors = new Set(others.map(other => other.color));
  const usedIcons = new Set(others.map(other => other.icon));
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Label id={`${id}-color`}>{colorLabel ?? tx("Kazetta színe")}</Label>
        <div role="group" aria-labelledby={`${id}-color`} className="flex flex-wrap gap-2">
          {TEAM_COLORS.map((color, index) => {
            const selected = value.color === color;
            const taken = !selected && usedColors.has(color);
            return (
              <button key={color} type="button" disabled={taken}
                onClick={() => onChange({ ...value, color })}
                title={tx(colorNames[index])} aria-label={taken ? tx("{0} (foglalt)", { "0": tx(colorNames[index]) }) : tx(colorNames[index])} aria-pressed={selected}
                className={cn("rounded-full transition-[color,background-color,border-color,box-shadow,opacity,translate,scale,rotate] disabled:cursor-not-allowed disabled:opacity-15",
                  selected ? "ring-2 ring-ring ring-offset-2 ring-offset-background" : "scale-90 opacity-50 not-disabled:hover:opacity-80")}>
                <Disc size={40} colorA={color} colorB={`color-mix(in oklch, ${color}, black 25%)`} icon={selected ? value.icon : undefined} />
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label id={`${id}-icon`}>{tx("Kazetta ikonja")}</Label>
        <div role="group" aria-labelledby={`${id}-icon`} className="flex flex-wrap gap-2">
          {playerIconIds.map(icon => {
            const { Icon, label } = playerIcons[icon];
            const selected = value.icon === icon;
            const taken = !selected && usedIcons.has(icon);
            return (
              <button key={icon} type="button" disabled={taken}
                onClick={() => onChange({ ...value, icon: selected ? undefined : icon })}
                title={tx(label)} aria-label={taken ? tx("{0} (foglalt)", { "0": tx(label) }) : tx(label)} aria-pressed={selected}
                style={selected ? { color: "#2a1240", backgroundColor: `color-mix(in oklch, ${value.color}, #fdf6ff 55%)`, borderColor: value.color } : undefined}
                className={cn("flex size-11 items-center justify-center rounded-full border-2 transition-[color,background-color,border-color,box-shadow,opacity,translate,scale,rotate] disabled:cursor-not-allowed disabled:opacity-25",
                  selected ? "ring-2 ring-ring ring-offset-2 ring-offset-background" : "border-border bg-muted/40 text-foreground not-disabled:hover:bg-muted")}>
                <Icon aria-hidden className="size-5" strokeWidth={2.4} />
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
