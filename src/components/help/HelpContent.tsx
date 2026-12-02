"use client";

import { shortcutList } from "@/lib/shortcuts";
import { cn } from "@/lib/utils";
import { helpModes, type HelpMode } from "./helpModes";
import { useT } from "@/lib/i18n/client";

const yearBox = "flex h-14 w-16 shrink-0 items-center justify-center rounded-[1.1rem] border-2 text-sm font-black";

/** A tiny picture of the core move; the card drops into place unless motion is reduced. */
function Example({ before, card, after }: { before: number; card: number; after: number }) {
  const tx = useT();
  return (
    <figure className="grid justify-items-center gap-2 rounded-[1.1rem] border-2 border-border bg-muted/40 p-3 pt-8">
      <div aria-hidden className="flex items-center gap-2">
        <span className={cn(yearBox, "border-border bg-card")}>{before}</span>
        <span className="flex rounded-[1.3rem] border-2 border-dashed border-primary/50 p-1">
          <span className={cn(yearBox, "help-drop border-primary bg-primary text-primary-foreground shadow-[0_4px_0_0_color-mix(in_oklch,var(--primary),black_30%)]")}>{card}</span>
        </span>
        <span className={cn(yearBox, "border-border bg-card")}>{after}</span>
      </div>
      <figcaption className="text-center text-xs font-bold text-muted-foreground">{tx("Példa: egy {0}-es dal {1} és {2} közé kerül.", { "0": card, "1": before, "2": after })}</figcaption>
    </figure>
  );
}

export function ShortcutTable() {
  const tx = useT();
  return (
    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2">
      {shortcutList.map(({ keys, label }) => (
        <div key={keys} className="contents">
          <dt><kbd className="inline-block min-w-8 rounded-[0.6rem] border-2 border-border bg-card px-2 py-0.5 text-center font-sans text-xs font-black shadow-[0_2px_0_0_var(--border)]">{tx(keys)}</kbd></dt>
          <dd className="text-sm font-semibold">{tx(label)}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function HelpContent({ mode }: { mode: HelpMode }) {
  const tx = useT();
  const { summary, steps, tips, example } = helpModes[mode];
  return (
    <div className="grid gap-3">
      <p className="text-sm font-bold">{tx(summary)}</p>
      <Example {...example} />
      <ol className="grid list-decimal gap-1.5 pl-5 text-sm font-semibold">
        {steps.map(step => <li key={step}>{tx(step)}</li>)}
      </ol>
      <ul className="grid list-disc gap-1.5 pl-5 text-sm text-muted-foreground">
        {tips.map(tip => <li key={tip}>{tx(tip)}</li>)}
      </ul>
      {mode === "party" && (
        // Keyboard shortcuts only make sense with a mouse-and-keyboard setup.
        <div className="hidden gap-2 pointer-fine:grid">
          <h3 className="text-[0.85rem] font-extrabold tracking-wide uppercase">{tx("Billentyűparancsok")}</h3>
          <ShortcutTable />
        </div>
      )}
    </div>
  );
}
