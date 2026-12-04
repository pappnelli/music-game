import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A column of a `fill` shell: on a screen that holds the whole page it scrolls on its own. The
 * padding keeps the press shadows and focus rings from being cut off at its edges.
 */
export const scrollColumn = "min-w-0 fit:min-h-0 fit:overflow-y-auto fit:overscroll-contain fit:px-1 fit:pt-0.5 fit:pb-3 *:shrink-0";

/** The row of such columns: it takes the height that is left and no more. */
export const fillColumns = "grid items-start gap-(--page-gap) fit:min-h-0 fit:flex-1 fit:grid-rows-[minmax(0,1fr)] fit:items-stretch";

/** Delay of the nth item of a list that enters one after the other. */
export const stagger = (index: number): CSSProperties => ({ animationDelay: `${Math.min(index, 12) * 40}ms` });

/**
 * Master and detail. From a laptop up they sit side by side, each scrolling on its own inside a
 * `fill` shell. Below that they are stacked, or, with `detailOpen`, only the detail shows.
 */
export default function SplitView({ master, detail, detailOpen = false, className }: {
  master: ReactNode;
  detail: ReactNode;
  detailOpen?: boolean;
  className?: string;
}) {
  return (
    <div className={cn(fillColumns, "grid-cols-[minmax(0,1fr)] lg:grid-cols-[20rem_minmax(0,1fr)] 3xl:grid-cols-[34rem_minmax(0,1fr)]", className)}>
      <div className={cn(scrollColumn, "flex flex-col gap-(--page-gap)", detailOpen && "max-lg:hidden")}>{master}</div>
      <div className={cn(scrollColumn, "flex flex-col gap-(--page-gap)")}>{detail}</div>
    </div>
  );
}
