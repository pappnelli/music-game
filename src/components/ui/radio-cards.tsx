"use client";

import type { ReactNode } from "react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

/** Card-like exclusive choices with room for a short explanation. */
export function RadioCards<T extends string>({ value, onValueChange, options, label, className }: {
  value: T;
  onValueChange: (value: T) => void;
  options: { value: T; label: ReactNode; hint?: ReactNode; icon?: ReactNode; disabled?: boolean }[];
  label: string;
  className?: string;
}) {
  return (
    <RadioGroupPrimitive.Root value={value} onValueChange={(next) => onValueChange(next as T)} aria-label={label} className={cn("grid gap-2", className)}>
      {options.map((option) => (
        <RadioGroupPrimitive.Item
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          className="group/radio flex w-full items-start gap-2.5 rounded-md border-2 border-border bg-muted/40 px-3 py-2.5 text-left outline-none transition-[background-color,border-color,scale] duration-200 ease-pop hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary/10"
        >
          <span aria-hidden className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-border bg-background group-data-[state=checked]/radio:border-primary">
            <span className="size-2.5 scale-0 rounded-full bg-primary transition-[scale] duration-300 ease-pop group-data-[state=checked]/radio:scale-100" />
          </span>
          <span className="flex min-w-0 flex-col gap-1">
            <span className="flex items-center gap-1.5 text-sm font-bold group-data-[state=checked]/radio:text-primary [&_svg]:size-4 [&_svg]:shrink-0">
              {option.icon}
              {option.label}
            </span>
            {option.hint && <span className="text-xs font-semibold text-muted-foreground">{option.hint}</span>}
          </span>
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  );
}
