import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** As many columns as fit, none narrower than `min`; one column where even that does not fit. */
export default function ResponsiveGrid({ min = "18rem", className, style, ...props }: ComponentProps<"div"> & { min?: string }) {
  return (
    <div className={cn("grid gap-(--page-gap)", className)}
      style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${min}), 1fr))`, ...style }} {...props} />
  );
}
