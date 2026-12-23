"use client";

import * as React from "react";
import { Switch as SwitchPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";

function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "group/switch peer relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border-2 border-border bg-muted p-0.5 shadow-press-sm outline-none transition-colors duration-200 after:absolute after:-inset-2 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:shadow-primary-deep",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-6 rounded-full bg-[#fde6f6] shadow-press-xs shadow-[#140a2b]/25 transition-[translate,width] duration-300 ease-pop group-active/switch:w-7 data-[state=checked]:translate-x-6 data-[state=unchecked]:translate-x-0 group-active/switch:data-[state=checked]:translate-x-5"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
