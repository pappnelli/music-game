import { cn } from "@/lib/utils";

/** A muted placeholder bar. Pulses unless the visitor prefers reduced motion. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("rounded-lg bg-muted motion-safe:animate-pulse", className)} />;
}

/** Placeholder for a loading card with a heading and a few list rows. */
export function SkeletonCard({ rows = 3, label, className }: { rows?: number; label: string; className?: string }) {
  return (
    <div role="status" className={cn("grid gap-3 rounded-2xl border border-border bg-card p-5 shadow-[0_6px_0_0_var(--border)]", className)}>
      <span className="sr-only">{label}</span>
      <Skeleton className="h-4 w-1/3" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <Skeleton className={cn("h-4", i % 2 ? "w-1/2" : "w-2/3")} />
        </div>
      ))}
    </div>
  );
}
