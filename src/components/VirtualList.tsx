"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const overscan = 8;

/**
 * A long list that only mounts the rows near the screen. Every row must have the same height
 * (`rowClassName`). It measures against the window, so it works whether the page or a column
 * around it is the thing that scrolls.
 */
export default function VirtualList({ count, rowClassName, label, className, children }: {
  count: number;
  rowClassName: string;
  label: string;
  className?: string;
  children: (index: number) => ReactNode;
}) {
  const list = useRef<HTMLUListElement>(null);
  const [view, setView] = useState({ start: 0, end: overscan * 2, height: 64 });

  useEffect(() => {
    const element = list.current;
    if (!element) return;
    let frame = 0;
    function measure() {
      if (!element) return;
      const height = (element.firstElementChild as HTMLElement | null)?.offsetHeight || 64;
      const { top } = element.getBoundingClientRect();
      const start = Math.min(count, Math.max(0, Math.floor(-top / height) - overscan));
      // A list still below the screen keeps its first rows, so it is never an empty box.
      const end = Math.min(count, Math.max(start + overscan, Math.ceil((window.innerHeight - top) / height) + overscan));
      setView(view => view.start === start && view.end === end && view.height === height ? view : { start, end, height });
    }
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    schedule();
    // Capture: scroll events of an inner column do not bubble up to the document.
    document.addEventListener("scroll", schedule, { capture: true, passive: true });
    window.addEventListener("resize", schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
      observer.disconnect();
    };
  }, [count]);

  const start = Math.min(view.start, count);
  const end = Math.min(view.end, count);
  return (
    <ul ref={list} aria-label={label} className={cn("@container", className)}
      style={{ paddingTop: start * view.height, paddingBottom: (count - end) * view.height }}>
      {Array.from({ length: end - start }, (_, offset) => (
        <li key={start + offset} aria-setsize={count} aria-posinset={start + offset + 1} className={rowClassName}>{children(start + offset)}</li>
      ))}
    </ul>
  );
}
