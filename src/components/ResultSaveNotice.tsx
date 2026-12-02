"use client";

import { Button } from "@/components/ui/button";
import { retryResults, useFailedResults } from "@/lib/resultRecorder";
import { useT } from "@/lib/i18n/client";

/** Shown only when a finished game could not be added to the history. */
export default function ResultSaveNotice() {
  const tx = useT();
  if (!useFailedResults()) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-[1.1rem] border-2 border-destructive/50 bg-card p-3 text-sm font-bold">
      <p>{tx("Az eredmény még nem került be az előzményeidbe.")}</p>
      <Button variant="outline" onClick={() => void retryResults()}>{tx("Mentés újra")}</Button>
    </div>
  );
}
