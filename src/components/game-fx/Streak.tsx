"use client";

import { Flame } from "lucide-react";
import { useT } from "@/lib/i18n/client";

/** How many right answers in a row; shown from two. */
export function streakOf(results: readonly boolean[]) {
  let count = 0;
  while (count < results.length && results[results.length - 1 - count]) count++;
  return count;
}

export default function Streak({ count }: { count: number }) {
  const tx = useT();
  if (count < 2) return null;
  return (
    <span key={count} className="inline-flex animate-pop-in-slow items-center gap-1.5 rounded-full border-2 border-secondary bg-secondary/15 px-3 py-1 text-sm font-black text-secondary">
      <Flame className="size-4" aria-hidden />{tx("{0} egymás után!", { "0": count })}
    </span>
  );
}
