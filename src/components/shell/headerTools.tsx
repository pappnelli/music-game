"use client";

import { useSyncExternalStore } from "react";
import { EllipsisVertical, Maximize, Minimize, Tv, type LucideIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";
import { useFullscreen } from "@/lib/device";
import { useT } from "@/lib/i18n/client";
import { tvModeOn, updateSettings, useSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";

/** One header control, described as data so it can be an icon button or a row of the "⋯" menu. */
export interface HeaderTool {
  id: string;
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  /** Set for on/off controls. */
  pressed?: boolean;
  destructive?: boolean;
  opensDialog?: boolean;
  /** false: of no use on a phone, so left out there. */
  phone?: boolean;
}

const never = () => () => {};

/** TV mode for shared-display screens. Not offered on phones, which are never the shared screen. */
export function useTvModeTool(): HeaderTool {
  const tx = useT();
  const settings = useSettings();
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const on = mounted && tvModeOn(settings);
  return {
    id: "tv", icon: Tv, pressed: on, phone: false,
    label: on ? tx("TV mód kikapcsolása") : tx("TV mód bekapcsolása"),
    onSelect: () => updateSettings({ tvMode: !on }),
  };
}

/** Fullscreen, or nothing where the browser has none (iPhone). */
export function useFullscreenTool(): HeaderTool | null {
  const tx = useT();
  const { supported, isFullscreen, toggle } = useFullscreen();
  if (!supported) return null;
  return {
    id: "fullscreen", icon: isFullscreen ? Minimize : Maximize, pressed: isFullscreen,
    label: isFullscreen ? tx("Kilépés a teljes képernyőből") : tx("Teljes képernyő"),
    onSelect: () => void toggle(),
  };
}

const tone = (tool: HeaderTool) => cn(
  tool.pressed && "bg-primary/15 text-primary",
  tool.destructive && "hover:bg-destructive/10 hover:text-destructive",
);

export function ToolButtons({ tools, className }: { tools: HeaderTool[]; className?: string }) {
  return (
    <div className={cn("flex items-center gap-1", className)}>
      {tools.map(tool => (
        <IconButton key={tool.id} label={tool.label} side="bottom" onClick={tool.onSelect} aria-pressed={tool.pressed}
          aria-haspopup={tool.opensDialog ? "dialog" : undefined}
          className={cn("size-10 shrink-0", tool.phone === false && "max-md:hidden", tone(tool))}>
          <tool.icon className="size-5" aria-hidden />
        </IconButton>
      ))}
    </div>
  );
}

/** The phone form of the header controls: everything behind one "⋯" button. */
export function ToolMenu({ tools, className }: { tools: HeaderTool[]; className?: string }) {
  const tx = useT();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" data-tool-menu aria-label={tx("További műveletek")}
          className={cn("flex size-10 shrink-0 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=open]:bg-muted", className)}>
          <EllipsisVertical className="size-5" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {tools.filter(tool => tool.phone !== false).map(tool => (
          <DropdownMenuItem key={tool.id} variant={tool.destructive ? "destructive" : "default"} className="min-h-11" onSelect={tool.onSelect}>
            <tool.icon aria-hidden />{" "}{tool.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
