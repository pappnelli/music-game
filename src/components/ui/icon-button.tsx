"use client";

import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";

/** An icon-only button always carries a name: read aloud, and shown on hover or focus. */
export function IconButton({ label, side, size = "icon", variant = "ghost", type, asChild, ...props }:
  ComponentProps<typeof Button> & { label: string; side?: "top" | "right" | "bottom" | "left" }) {
  return (
    <Tooltip label={label} side={side}>
      <Button asChild={asChild} type={asChild ? type : type ?? "button"} size={size} variant={variant} aria-label={label} {...props} />
    </Tooltip>
  );
}
