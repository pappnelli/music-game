import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Turns its content over on mount: the back of the card shows "?", the front is the answer. */
export default function FlipReveal({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("fx-flip-stage w-full max-w-xs shrink-0", className)}>
      <div className="fx-flip relative">
        <div className="fx-flip-face">{children}</div>
        <div aria-hidden className="fx-flip-back absolute inset-0 flex items-center justify-center rounded-xl border-2 border-primary-deep bg-gradient-to-br from-primary to-secondary text-7xl font-black text-primary-foreground">?</div>
      </div>
    </div>
  );
}
