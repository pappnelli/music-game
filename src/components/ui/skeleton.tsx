import { cn } from "@/lib/utils";

/** A muted placeholder bar with a light sweeping over it. Still under reduced motion. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("relative overflow-hidden rounded-lg bg-muted", className)}>
      <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-primary/20 to-transparent motion-safe:animate-shimmer" />
    </div>
  );
}

/** Placeholder for a loading card with a heading and a few list rows. */
export function SkeletonCard({ rows = 3, label, className }: { rows?: number; label: string; className?: string }) {
  return (
    <div role="status" className={cn("grid gap-3 rounded-lg border-2 border-border bg-card p-5 shadow-press-lg", className)}>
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
