"use client";

import { createContext, useContext, useId, useState, type ComponentProps } from "react";
import { Tabs as TabsPrimitive } from "radix-ui";
import * as m from "motion/react-m";
import { spring } from "@/components/ui/motion";
import { cn } from "@/lib/utils";

const TabsContext = createContext({ value: "", id: "" });

export function Tabs({ value, defaultValue = "", onValueChange, className, ...props }: ComponentProps<typeof TabsPrimitive.Root>) {
  const [own, setOwn] = useState(defaultValue);
  const id = useId();
  const current = value ?? own;
  return (
    <TabsContext.Provider value={{ value: current, id }}>
      <TabsPrimitive.Root value={current} onValueChange={(next) => { setOwn(next); onValueChange?.(next); }}
        className={cn("flex min-h-0 flex-col gap-3", className)} {...props} />
    </TabsContext.Provider>
  );
}

export function TabsList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  return <TabsPrimitive.List className={cn("flex shrink-0 gap-1 overflow-x-auto border-b-2 border-border", className)} {...props} />;
}

export function TabsTrigger({ value, className, children, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  const tabs = useContext(TabsContext);
  return (
    <TabsPrimitive.Trigger
      value={value}
      className={cn("relative flex min-h-11 shrink-0 items-center gap-1.5 rounded-t-md px-4 text-sm font-extrabold text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset data-[state=active]:text-primary [&_svg]:size-4", className)}
      {...props}
    >
      {children}
      {tabs.value === value && <m.span layoutId={tabs.id} transition={spring} aria-hidden className="absolute inset-x-2 bottom-0 h-1 rounded-full bg-primary" />}
    </TabsPrimitive.Trigger>
  );
}

export function TabsContent({ className, ...props }: ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content className={cn("min-h-0 outline-none animate-in fade-in-0 slide-in-from-bottom-2 duration-300", className)} {...props} />;
}
