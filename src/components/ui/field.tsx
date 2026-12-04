"use client";

import { createContext, useContext, useId, type ReactNode } from "react";
import FieldError from "@/components/FieldError";
import { cn } from "@/lib/utils";

interface FieldContextValue {
  id: string;
  labelId: string;
  describedBy?: string;
  invalid: boolean;
  label: ReactNode;
}

const FieldContext = createContext<FieldContextValue | null>(null);

/** Inputs, selects and sliders read their id and error state from the surrounding Field. */
export const useField = () => useContext(FieldContext);

export function Field({ label, hint, error, className, children }: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const labelId = id + "-label";
  const hintId = id + "-hint";
  const errorId = id + "-error";
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(" ") || undefined;

  return (
    <FieldContext.Provider value={{ id, labelId, describedBy, invalid: !!error, label }}>
      <div data-slot="field" className={cn("grid min-w-0 gap-1.5", className)}>
        <label id={labelId} htmlFor={id} className="text-sm font-bold">{label}</label>
        {children}
        <FieldError id={errorId} message={error} />
        {hint && <span id={hintId} className="t-caption">{hint}</span>}
      </div>
    </FieldContext.Provider>
  );
}
