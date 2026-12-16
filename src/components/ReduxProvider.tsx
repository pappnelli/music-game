"use client";

import { persistor, store } from "@/lib/store";
import { ReactNode, useEffect } from "react";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/lib/integration/react";

export function ReduxProvider({ children }: { children: ReactNode }) {
  // A phone browser may drop the page the moment it is left: write the game down first.
  useEffect(() => {
    const save = () => { if (document.visibilityState !== "visible") void persistor.flush(); };
    const leave = () => void persistor.flush();
    document.addEventListener("visibilitychange", save);
    window.addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", save);
      window.removeEventListener("pagehide", leave);
    };
  }, []);
  return <Provider store={store}><PersistGate loading={null} persistor={persistor}>{children}</PersistGate></Provider>;
}
