import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * One shared "nothing here yet" block: a round tinted icon badge, a bold title, one line of
 * help and an optional action. `compact` drops the badge for use inside an existing card list.
 */
export function EmptyState({ icon: Icon, title, description, action, compact, className }: {
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-2 text-center animate-in fade-in-0 zoom-in-95 duration-300", compact ? "py-2" : "rounded-lg border-2 border-dashed border-border px-4 py-6", className)}>
      {Icon && !compact && (
        <span className="flex size-12 items-center justify-center rounded-full border-2 border-primary/40 bg-primary/10 text-primary shadow-press-sm shadow-primary-deep animate-float">
          <Icon className="size-6" aria-hidden />
        </span>
      )}
      <p className="font-black">{title}</p>
      {description && <p className="max-w-sm text-sm font-semibold text-muted-foreground">{description}</p>}
      {action && <div className="mt-1 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
