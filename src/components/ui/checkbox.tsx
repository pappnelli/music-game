"use client"

import * as React from "react"
import { Checkbox as CheckboxPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

function Checkbox({ className, ...props }: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer relative flex size-6 shrink-0 items-center justify-center rounded-sm border-2 border-border bg-input outline-none transition-[background-color,border-color,box-shadow,scale] duration-200 ease-pop after:absolute after:-inset-2.5 hover:border-primary/60 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-90 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=checked]:ring-4 data-[state=checked]:ring-primary/20",
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator data-slot="checkbox-indicator" className="grid place-content-center">
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4.5 12.5 10 18 19.5 6.5" pathLength={1} className="animate-draw [stroke-dasharray:1]" />
        </svg>
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

/** A checkbox with its sentence: the whole row is the touch target. */
function CheckboxField({ className, children, ...props }: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <label className={cn("flex min-h-11 cursor-pointer items-center gap-3 text-sm font-bold has-disabled:cursor-not-allowed", className)}>
      <Checkbox {...props} />
      <span>{children}</span>
    </label>
  )
}

export { Checkbox, CheckboxField }
