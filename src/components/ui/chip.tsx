"use client";

import type { ComponentProps, ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** A pill that is on or off. Flat on purpose: it is one of many in a list. */
export function Chip({ selected, tone = "primary", className, children, ...props }:
  ComponentProps<"button"> & { selected: boolean; tone?: "primary" | "accent" }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex min-h-9 items-center gap-1 rounded-full border-2 px-3.5 text-xs font-bold whitespace-nowrap outline-none transition-[background-color,border-color,color,scale] duration-200 ease-pop focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-90",
        selected
          ? tone === "primary" ? "border-primary bg-primary/15 text-primary" : "border-accent bg-accent/15 text-foreground"
          : "border-border bg-muted/40 text-muted-foreground hover:border-primary/40 hover:text-foreground",
        className,
      )}
      {...props}
    >
      {selected && <Check className="size-3.5 animate-pop-in-fast" strokeWidth={4} aria-hidden />}
      {children}
    </button>
  );
}

/** Many-of-many choice, with optional "all" and "none" shortcuts. */
export function ChipGroup({ options, selected, onChange, label, allValues, allLabel, noneLabel, className, children }: {
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (selected: string[]) => void;
  label: string;
  /** What "all" selects, when `children` adds chips beyond `options`. */
  allValues?: string[];
  allLabel?: string;
  noneLabel?: string;
  className?: string;
  children?: ReactNode;
}) {
  const shortcut = "min-h-9 rounded-full px-2 text-xs font-bold text-muted-foreground underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50";
  return (
    <div role="group" aria-label={label} className={cn("flex flex-wrap items-center gap-2", className)}>
      {options.map((option) => (
        <Chip
          key={option.value}
          selected={selected.includes(option.value)}
          onClick={() => onChange(selected.includes(option.value) ? selected.filter((v) => v !== option.value) : [...selected, option.value])}
        >
          {option.label}
        </Chip>
      ))}
      {children}
      {(allLabel || noneLabel) && (
        // Kept together, so one shortcut is never left alone on a line of its own.
        <span className="flex">
          {allLabel && <button type="button" className={shortcut} onClick={() => onChange(allValues ?? options.map((o) => o.value))}>{allLabel}</button>}
          {noneLabel && <button type="button" className={shortcut} onClick={() => onChange([])}>{noneLabel}</button>}
        </span>
      )}
    </div>
  );
}
