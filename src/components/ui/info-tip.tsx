"use client";

import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/lib/i18n/client";

/** A longer explanation behind a tap: the screen itself keeps one short line. */
export function InfoTip({ about, children }: { about: string; children: React.ReactNode }) {
  const tx = useT();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={tx("Magyarázat: {0}", { "0": about })}>
          <Info aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="font-semibold">{children}</PopoverContent>
    </Popover>
  );
}
