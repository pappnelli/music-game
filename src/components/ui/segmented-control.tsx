"use client";

import { useId, type ReactNode } from "react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import * as m from "motion/react-m";
import { spring } from "@/components/ui/motion";
import { cn } from "@/lib/utils";

/** Two to four exclusive choices in one bar; the highlight slides to the chosen one. */
export function SegmentedControl<T extends string>({ value, onValueChange, options, label, className }: {
  value: T | undefined;
  onValueChange: (value: T) => void;
  options: { value: T; label: ReactNode; icon?: ReactNode; lang?: string }[];
  label: string;
  className?: string;
}) {
  const id = useId();
  return (
    <RadioGroupPrimitive.Root
      value={value ?? ""}
      onValueChange={(next) => onValueChange(next as T)}
      aria-label={label}
      orientation="horizontal"
      className={cn("grid auto-cols-fr grid-flow-col gap-1 rounded-full border-2 border-border bg-muted/50 p-1", className)}
    >
      {options.map((option) => (
        <RadioGroupPrimitive.Item
          key={option.value}
          value={option.value}
          lang={option.lang}
          className="relative flex min-h-10 min-w-0 items-center justify-center rounded-full px-2 text-sm font-bold text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=checked]:text-primary-foreground"
        >
          {value === option.value && (
            <m.span layoutId={id} transition={spring} aria-hidden className="absolute inset-0 rounded-full bg-primary shadow-press-xs shadow-primary-deep" />
          )}
          <span className="relative flex min-w-0 items-center gap-1.5 [&_svg]:size-4 [&_svg]:shrink-0">
            {option.icon}
            <span className="truncate">{option.label}</span>
          </span>
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  );
}
