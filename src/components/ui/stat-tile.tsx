"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { animate } from "motion";
import { motionAllowed } from "@/components/ui/motion";
import { cn } from "@/lib/utils";

/** A number that counts up to its value, and from the previous value when it changes. */
export function CountUp({ value, from = 0, className }: { value: number; from?: number; className?: string }) {
  const node = useRef<HTMLSpanElement>(null);
  const shown = useRef(from);

  useEffect(() => {
    const element = node.current;
    if (!element) return;
    const write = (n: number) => { shown.current = n; element.textContent = String(Math.round(n)); };
    if (!motionAllowed()) return write(value);
    const run = animate(shown.current, value, { duration: 0.8, ease: "easeOut", onUpdate: write });
    return () => run.stop();
  }, [value]);

  return <span ref={node} className={cn("tabular-nums", className)}>{value}</span>;
}

export function StatTile({ label, value, icon, className }: { label: ReactNode; value: number | string; icon?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-1 rounded-md border-2 border-border bg-muted/40 p-3 text-center animate-pop-in", className)}>
      {icon && <span className="text-primary [&_svg]:size-5" aria-hidden>{icon}</span>}
      <span className="text-2xl leading-none font-black">{typeof value === "number" ? <CountUp value={value} /> : value}</span>
      <span className="t-caption">{label}</span>
    </div>
  );
}

export function Progress({ value, max = 100, label, className }: { value: number; max?: number; label: string; className?: string }) {
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}
      className={cn("h-3 w-full overflow-hidden rounded-full border-2 border-border bg-muted", className)}>
      <div className="h-full origin-left rounded-full bg-gradient-to-r from-primary via-secondary to-accent transition-transform duration-700 ease-out" style={{ transform: `scaleX(${ratio})` }} />
    </div>
  );
}
