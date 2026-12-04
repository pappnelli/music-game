"use client";

import type { ReactNode } from "react";
import { Collapsible as CollapsiblePrimitive } from "radix-ui";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** An animated "show more" section. Replaces `<details>`. */
export function Collapsible({ title, children, defaultOpen, className, contentClassName }: {
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  contentClassName?: string;
}) {
  return (
    <CollapsiblePrimitive.Root defaultOpen={defaultOpen} className={cn("min-w-0", className)}>
      <CollapsiblePrimitive.Trigger className="group/collapsible flex min-h-11 w-full items-center justify-between gap-3 rounded-md text-left text-sm font-bold outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50">
        <span className="min-w-0">{title}</span>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
          <ChevronDown className="size-4 transition-transform duration-300 ease-pop group-data-[state=open]/collapsible:rotate-180" aria-hidden />
        </span>
      </CollapsiblePrimitive.Trigger>
      <CollapsiblePrimitive.Content className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
        <div className={cn("grid gap-3 px-0.5 pt-2 pb-1.5", contentClassName)}>{children}</div>
      </CollapsiblePrimitive.Content>
    </CollapsiblePrimitive.Root>
  );
}
