"use client";

import { useRef, useState, type ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { SectionTitle } from "@/components/layout/section";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useT } from "@/lib/i18n/client";
import { useEdgeFadeStyle } from "@/lib/useEdgeFade";
import { cn } from "@/lib/utils";

/**
 * One group of settings. On a phone (upright or sideways) it is a single row that tells what is chosen and opens a bottom
 * sheet; from a tablet up it is a card with everything in view.
 */
export default function SettingsPanel({ title, icon: Icon, iconClassName, summary, className, quick, children }: {
  title: string;
  icon: LucideIcon;
  iconClassName: string;
  summary: ReactNode;
  className?: string;
  /** What a phone can change right under the row, without opening the sheet. */
  quick?: ReactNode;
  children: ReactNode;
}) {
  const tx = useT();
  const [open, setOpen] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const fade = useEdgeFadeStyle(card, "y");

  return (
    <>
      <div className="overflow-hidden rounded-lg border-2 border-border bg-card shadow-press-md animate-pop-in md:tall:hidden">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left outline-none transition-[background-color] hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted">
          <Icon className={cn("size-5", iconClassName)} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block t-section">{title}</span>
          <span className="block text-sm font-semibold text-muted-foreground">{summary}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </button>
      {quick && <div className="px-4 pb-3">{quick}</div>}
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="gap-0" aria-describedby={undefined}>
          <SheetHeader className="shrink-0 pt-2">
            <SheetTitle className="flex items-center gap-2"><Icon className={cn("size-5", iconClassName)} aria-hidden />{title}</SheetTitle>
          </SheetHeader>
          <div className="flex min-h-0 flex-col gap-5 overflow-y-auto px-4 pt-1 pb-4">{children}</div>
          <div className="shrink-0 border-t-2 border-border p-3">
            <SheetClose asChild><Button size="lg" className="w-full">{tx("Kész")}</Button></SheetClose>
          </div>
        </SheetContent>
      </Sheet>

      <Card ref={card} style={fade} className={cn("hidden gap-4 p-4 animate-pop-in sm:p-5 md:tall:flex lg:w-80 lg:shrink-0 lg:gap-3 lg:overflow-y-auto xl:w-96", className)}>
        <SectionTitle icon={Icon} iconClassName={iconClassName}>{title}</SectionTitle>
        {children}
      </Card>
    </>
  );
}
