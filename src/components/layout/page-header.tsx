import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The bar at the top of a screen: back arrow or brand mark, title with an optional subtitle, and the
 * controls on the right. It stays put while the page below it changes (view-transition-name).
 */
export default function PageHeader({ leading, title, subtitle, heading: Heading = "h1", actions, className, innerClassName }: {
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  /** "span" where the page brings its own h1. */
  heading?: "h1" | "span";
  actions?: ReactNode;
  className?: string;
  innerClassName?: string;
}) {
  return (
    <header className={cn("sticky top-0 z-(--z-header) border-b-2 border-border bg-background/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl [view-transition-name:site-header]", className)}>
      <div className={cn("mx-auto flex h-14 w-full items-center gap-2 pr-[max(var(--page-x),env(safe-area-inset-right))] pl-[max(var(--page-x),env(safe-area-inset-left))] short:h-12", innerClassName)}>
        {leading}
        <div className="min-w-0">
          <Heading className="block truncate text-lg leading-tight font-black tracking-tight sm:text-xl">{title}</Heading>
          {subtitle && <p className="truncate t-caption">{subtitle}</p>}
        </div>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">{actions}</div>
      </div>
    </header>
  );
}
