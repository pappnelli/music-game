"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import Disc from "@/components/Disc";
import { cn } from "@/lib/utils";

/**
 * Stretches an element from one edge of the page to the other, whatever padding or max width the
 * containers around it have. Only where it already spans the page's content: next to a sidebar
 * column it stays inside its own column.
 */
export function useFullBleed<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    const main = element?.closest("main");
    const page = main?.parentElement;
    if (!element || !main || !page) return;
    // A column that scrolls on its own is the edge: reaching past it would make it scroll sideways.
    const scroller = () => {
      for (let node = element.parentElement; node && node !== main; node = node.parentElement) {
        if (/auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
      }
    };
    const update = () => {
      element.style.marginLeft = element.style.marginRight = element.style.width = "";
      const box = element.getBoundingClientRect();
      const column = scroller();
      const edges = (column ?? page).getBoundingClientRect();
      const style = getComputedStyle(main);
      const mainBox = main.getBoundingClientRect();
      const content = mainBox.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      if (!box.width || box.width < content - 48) return;
      const width = column ? column.clientWidth : Math.min(edges.width, main.clientWidth < mainBox.width ? main.clientWidth : edges.width);
      element.style.width = `${width}px`;
      element.style.marginLeft = `${edges.left - box.left}px`;
      // Negative on the right too: a scrolling parent counts the margin box, its own padding added.
      element.style.marginRight = `${box.right - edges.left - width}px`;
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(page);
    observer.observe(main);
    return () => observer.disconnect();
  }, []);
  return ref;
}

/** The strip the timeline in play sits in: edge to edge, with a rule above and below. */
export function TimelineFrame({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useFullBleed<HTMLDivElement>();
  return <div ref={ref} data-timeline-frame="" className={cn("relative w-full min-w-0 shrink-0 self-stretch border-y-2 border-primary/25 bg-card/60 shadow-press-md", className)}>{children}</div>;
}

/** The song being guessed, face down. */
export function MysteryCard() {
  return (
    <div aria-hidden className="relative flex aspect-[4/3] w-full max-w-xs animate-pop-in flex-col items-center justify-center gap-2 self-center justify-self-center overflow-hidden rounded-xl border-2 border-primary-deep bg-gradient-to-br from-primary to-secondary shadow-press-lg shadow-primary-deep max-sm:aspect-auto max-sm:flex-row max-sm:py-3 [@media(max-height:50rem)]:lg:gap-1">
      <Disc size={56} spin spinDuration="4s" colorA="var(--card)" colorB="var(--secondary)" shadow="0 4px 0 0 rgba(20,10,43,0.35)" />
      <span className="animate-float text-6xl leading-none font-black text-primary-foreground [@media(max-height:50rem)]:lg:text-5xl">?</span>
    </div>
  );
}
