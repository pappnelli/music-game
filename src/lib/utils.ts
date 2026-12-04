import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// Names added in globals.css; without them tailwind-merge reads "shadow-press-md" as a colour
// and drops it next to "shadow-primary-deep".
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      shadow: ["press-xs", "press-sm", "press-md", "press-lg", "press-xl"],
      animate: ["pop-in-fast", "pop-in", "pop-in-slow", "twinkle", "float", "wiggle", "item-in", "draw", "shimmer"],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
