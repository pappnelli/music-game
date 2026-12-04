"use client";

import { useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motionAllowed } from "@/components/ui/motion";
import { cn } from "@/lib/utils";

/**
 * A number with round minus and plus buttons. While typing, the box keeps what was typed and only
 * reports allowed values, so "12" can be entered even when the minimum is 2.
 */
export function Stepper({ value, onChange, min = 0, max, nullable, decreaseLabel, increaseLabel, placeholder, label, className }: {
  /** `null` means "not set", allowed with `nullable`. */
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  nullable?: boolean;
  decreaseLabel: string;
  increaseLabel: string;
  placeholder?: string;
  /** Accessible name of the number box. */
  label?: string;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const box = useRef<HTMLInputElement>(null);
  const allowed = (number: number) => Number.isFinite(number) && number >= min && (max === undefined || number <= max);

  function step(by: number) {
    const next = value === null ? min : Math.max(min, Math.min(max ?? Infinity, value + by));
    if (next === value) return;
    setDraft(null);
    onChange(next);
    // The new number rolls in from the side it came from.
    if (motionAllowed()) {
      box.current?.animate(
        [{ transform: `translateY(${by > 0 ? 25 : -25}%)`, opacity: 0.2 }, { transform: "none", opacity: 1 }],
        { duration: 220, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
      );
    }
  }

  const buttonClass = "size-10 shrink-0";

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <Button type="button" size="icon" variant="outline" className={buttonClass} disabled={value === null ? nullable : value <= min} onClick={() => step(-1)} aria-label={decreaseLabel}>
        <Minus />
      </Button>
      <Input
        ref={box}
        type="number"
        inputMode="numeric"
        aria-label={label}
        placeholder={placeholder}
        min={min}
        max={max}
        value={draft ?? value ?? ""}
        onChange={(event) => {
          const text = event.target.value;
          setDraft(text);
          if (!text) { if (nullable) onChange(null); }
          else if (allowed(Number(text))) onChange(Number(text));
        }}
        onBlur={() => setDraft(null)}
        className="flex-1 rounded-full px-1 text-center font-black tabular-nums"
      />
      <Button type="button" size="icon" variant="outline" className={buttonClass} disabled={value !== null && max !== undefined && value >= max} onClick={() => step(1)} aria-label={increaseLabel}>
        <Plus />
      </Button>
    </div>
  );
}
