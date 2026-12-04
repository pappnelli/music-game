import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

// Every pill presses: it lifts a little on hover and sinks into its shadow when pushed.
const buttonVariants = cva(
  "group/button inline-flex max-w-full shrink-0 items-center justify-center rounded-full border-2 border-transparent bg-clip-padding text-sm font-bold whitespace-nowrap transition-[color,background-color,border-color,box-shadow,translate,filter,opacity] duration-150 ease-out outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-press-md shadow-primary-deep hover:-translate-y-0.5 hover:shadow-press-lg hover:brightness-110 active:translate-y-1 active:shadow-none",
        secondary:
          "bg-secondary text-secondary-foreground shadow-press-md shadow-secondary-deep hover:-translate-y-0.5 hover:shadow-press-lg hover:brightness-110 active:translate-y-1 active:shadow-none",
        outline:
          "border-primary/40 bg-background text-foreground shadow-press-sm hover:-translate-y-px hover:border-primary hover:bg-primary/10 active:translate-y-0.5 active:shadow-none aria-expanded:border-primary aria-expanded:bg-primary/10",
        ghost:
          "hover:bg-muted hover:text-foreground active:scale-95 aria-expanded:bg-muted dark:hover:bg-muted/50",
        destructive:
          "border-destructive/40 bg-destructive/10 text-destructive shadow-press-sm hover:-translate-y-px hover:border-destructive hover:bg-destructive/20 focus-visible:ring-destructive/30 active:translate-y-0.5 active:shadow-none",
        link: "rounded-none text-primary underline-offset-4 hover:underline",
      },
      // Touch targets: the default is 44px; nothing a player taps is smaller than `sm`.
      size: {
        default: "h-11 gap-2 px-5",
        xs: "h-7 gap-1 px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-9 gap-1.5 px-3.5 text-[0.8rem] [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-13 gap-2 px-6 text-base [&_svg:not([class*='size-'])]:size-5",
        xl: "h-15 gap-2.5 px-8 text-lg [&_svg:not([class*='size-'])]:size-6",
        icon: "size-11 [&_svg:not([class*='size-'])]:size-5",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-9",
        "icon-lg": "size-13 [&_svg:not([class*='size-'])]:size-6",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
