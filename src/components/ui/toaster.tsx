"use client";

import { useToast } from "./use-toast";

export function Toaster() {
  const { message } = useToast();

  if (!message) return null;

  return (
    <div className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[calc(1rem+env(safe-area-inset-bottom)+var(--tabbar-offset,0px))] z-50 rounded-full border-2 border-primary bg-popover px-5 py-2.5 text-sm font-bold text-popover-foreground shadow-[0_4px_0_0_color-mix(in_oklch,var(--primary),black_25%)] backdrop-blur-xl animate-in fade-in-0 slide-in-from-bottom-4">
      {message}
    </div>
  );
}
