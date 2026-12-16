"use client";

import { Slider as SliderPrimitive } from "radix-ui";

import { useField } from "@/components/ui/field";
import { cn } from "@/lib/utils";

/**
 * One handle for a single value, two for a range. The handle is a little record, and it shows
 * its value in a bubble while it is held or focused.
 */
export function Slider({ value, onValueChange, onValueCommit, min = 0, max = 100, step = 1, labels, format = String, disabled, className }: {
  value: number[];
  onValueChange: (value: number[]) => void;
  /** Once, when the handle is let go. */
  onValueCommit?: (value: number[]) => void;
  min?: number;
  max?: number;
  step?: number;
  /** One accessible name per handle. */
  labels: string[];
  format?: (value: number) => string;
  disabled?: boolean;
  className?: string;
}) {
  const field = useField();
  return (
    <SliderPrimitive.Root
      id={field?.id}
      value={value}
      onValueChange={onValueChange}
      onValueCommit={onValueCommit}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      className={cn("relative flex h-11 w-full cursor-pointer touch-none items-center select-none data-[disabled]:opacity-50", className)}
    >
      <SliderPrimitive.Track className="relative h-3 grow overflow-hidden rounded-full border-2 border-border bg-muted">
        <SliderPrimitive.Range className="absolute h-full bg-gradient-to-r from-primary via-secondary to-accent" />
      </SliderPrimitive.Track>
      {value.map((current, index) => (
        <SliderPrimitive.Thumb
          key={index}
          aria-label={labels[index]}
          aria-valuetext={format(current)}
          className="group/thumb relative block size-7 cursor-grab rounded-full border-4 border-primary bg-primary-foreground shadow-press-xs shadow-primary-deep outline-none transition-[scale] duration-200 ease-pop hover:scale-110 focus-visible:ring-4 focus-visible:ring-ring/40 active:scale-125 active:cursor-grabbing"
        >
          <span aria-hidden className="absolute inset-[7px] rounded-full bg-primary" />
          <span aria-hidden className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 scale-0 rounded-full bg-foreground px-2.5 py-1 text-xs font-black whitespace-nowrap text-background tabular-nums transition-[scale] duration-200 ease-pop group-focus-visible/thumb:scale-100 group-active/thumb:scale-100">
            {format(current)}
          </span>
        </SliderPrimitive.Thumb>
      ))}
    </SliderPrimitive.Root>
  );
}
