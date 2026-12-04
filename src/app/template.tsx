import { ViewTransition, type ReactNode } from "react";

/** A template remounts on navigation, which is what gives each page its enter and exit animation. */
export default function Template({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-enter" exit="page-exit" default="none">
      {children}
    </ViewTransition>
  );
}
