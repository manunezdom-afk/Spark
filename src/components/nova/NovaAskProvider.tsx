"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

import { isFocusedRoute } from "@/components/layout/navigation";

import { NovaAskDialog } from "./NovaAskDialog";

const NovaAskContext = createContext<() => void>(() => {});

/** Abre el panel de Nova. */
export const useAskNova = () => useContext(NovaAskContext);

export function NovaAskProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // En una sesión o una prueba Nova ya está delante: otra encima estorba.
  const enabled = !isFocusedRoute(pathname);

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable=true]")) return;
      if (document.querySelector("[role=dialog]")) return;
      e.preventDefault();
      setOpen(true);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [enabled]);

  return (
    <NovaAskContext.Provider value={() => setOpen(true)}>
      {children}
      {enabled && <NovaAskDialog open={open} onOpenChange={setOpen} />}
    </NovaAskContext.Provider>
  );
}
