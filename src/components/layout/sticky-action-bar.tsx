import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The main actions of a screen, kept at the bottom within thumb reach. `hint` floats above it. */
export default function StickyActionBar({ hint, className, children }: { hint?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={cn("sticky bottom-0 z-(--z-header) flex items-center justify-between gap-3 border-t-2 border-border bg-background/90 pt-3 pr-[max(var(--page-x),env(safe-area-inset-right))] pb-[calc(0.75rem+env(safe-area-inset-bottom))] pl-[max(var(--page-x),env(safe-area-inset-left))] backdrop-blur-xl short:pt-2 short:pb-[calc(0.5rem+env(safe-area-inset-bottom))]", className)}>
      {hint && <p className="absolute bottom-full left-0 mb-2 w-full px-4 text-right text-xs font-semibold text-secondary sm:px-6">{hint}</p>}
      {children}
    </div>
  );
}
