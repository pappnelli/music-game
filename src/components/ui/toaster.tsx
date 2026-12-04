"use client";

import { Disc3 } from "lucide-react";
import { dismissToast, useToast } from "./use-toast";

export function Toaster() {
  const { message } = useToast();

  if (!message) return null;

  return (
    <button
      type="button"
      role="status"
      key={message}
      onClick={dismissToast}
      className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[calc(1rem+env(safe-area-inset-bottom)+var(--tabbar-offset,0px))] z-(--z-toast) flex max-w-[calc(100%-2rem)] items-center gap-2.5 rounded-full border-2 border-primary bg-popover px-5 py-2.5 text-left text-sm font-bold text-popover-foreground shadow-press-md shadow-primary-deep backdrop-blur-xl animate-in fade-in-0 slide-in-from-bottom-4 duration-300 ease-pop"
    >
      <Disc3 className="size-5 shrink-0 text-primary animate-in spin-in-180 duration-700" aria-hidden />
      {message}
    </button>
  );
}
