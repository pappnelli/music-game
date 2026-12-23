"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { useField } from "@/components/ui/field"

/** The one look of everything you type or pick into. */
export const controlClass =
  "w-full min-w-0 rounded-lg border-2 border-border bg-input text-base font-semibold text-foreground outline-none transition-[border-color,box-shadow,background-color] duration-200 placeholder:font-medium placeholder:text-muted-foreground hover:border-primary/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/25"

function useControlProps(props: { id?: string; "aria-describedby"?: string; "aria-invalid"?: React.AriaAttributes["aria-invalid"] }) {
  const field = useField()
  return {
    id: props.id ?? field?.id,
    "aria-describedby": props["aria-describedby"] ?? field?.describedBy,
    "aria-invalid": props["aria-invalid"] ?? (field?.invalid || undefined),
  }
}

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        controlClass,
        "h-11 rounded-full border-rim bg-field [color-scheme:light] px-4 text-field-foreground placeholder:text-field-muted file:mr-3 file:inline-flex file:h-full file:border-0 file:bg-transparent file:text-sm file:font-bold file:text-primary",
        className
      )}
      {...props}
      {...useControlProps(props)}
    />
  )
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(controlClass, "min-h-24 border-rim bg-field [color-scheme:light] p-3 text-field-foreground placeholder:text-field-muted", className)}
      {...props}
      {...useControlProps(props)}
    />
  )
}

export { Input, Textarea }
