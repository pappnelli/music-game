"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { fillColumns, scrollColumn } from "@/components/layout/split-view";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * Long reading text: a table of contents beside a panel of readable width. The contents come from
 * the `section[data-toc]` blocks of the panel, and the one being read is marked.
 */
export default function ReadingLayout({ children }: { children: ReactNode }) {
  const tx = useT();
  const panel = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<{ id: string; label: string }[]>([]);
  const [active, setActive] = useState("");

  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    const sections = [...element.querySelectorAll<HTMLElement>("section[data-toc]")];
    setItems(sections.map(section => ({ id: section.id, label: section.querySelector("h2")?.textContent ?? "" })));
    let frame = 0;
    function mark() {
      if (!element) return;
      // The last section whose heading has passed the upper third of the screen; at the very end, the last one.
      const line = window.innerHeight / 3;
      const bottom = element.scrollTop > 0 && element.scrollTop + element.clientHeight >= element.scrollHeight - 2;
      const current = bottom ? sections.at(-1) : sections.filter(section => section.getBoundingClientRect().top <= line).at(-1) ?? sections[0];
      setActive(current?.id ?? "");
    }
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(mark); };
    schedule();
    document.addEventListener("scroll", schedule, { capture: true, passive: true });
    return () => { cancelAnimationFrame(frame); document.removeEventListener("scroll", schedule, { capture: true }); };
  }, [children]);

  return (
    <div className={cn(fillColumns, "grid-cols-[minmax(0,1fr)] justify-center max-lg:mx-auto max-lg:w-full max-lg:max-w-3xl lg:grid-cols-[16rem_minmax(0,48rem)]")}>
      <nav aria-label={tx("Tartalom")} className={scrollColumn}>
        <ul className="flex gap-2 overflow-x-auto pb-1.5 [scrollbar-width:none] lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
          {items.map(item => (
            <li key={item.id} className="shrink-0 whitespace-nowrap lg:whitespace-normal">
              <a href={`#${item.id}`} aria-current={item.id === active ? "location" : undefined}
                className="flex min-h-11 items-center rounded-full border-2 border-panel-rim bg-panel px-4 py-1 text-sm font-black text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=location]:bg-candy aria-[current=location]:text-candy-ink lg:rounded-md">{item.label}</a>
            </li>
          ))}
        </ul>
      </nav>
      <div ref={panel} tabIndex={-1} className={cn(scrollColumn, "flex flex-col gap-(--page-gap) outline-none [&_section[data-toc]]:scroll-mt-[calc(5rem+env(safe-area-inset-top))]")}>
        {children}
      </div>
    </div>
  );
}
