"use client";

import { useEffect, useState } from "react";

const storageKey = (key: string) => `spark:borrador:${key}`;
/** `tab` dura hasta cerrar la pestaña; `device`, hasta que se borre. */
type Keep = "tab" | "device";

/** Texto a medio escribir que sobrevive a una recarga accidental. */
export function useDraft(
  key: string,
  { initial = "", keep = "tab" }: { initial?: string; keep?: Keep } = {},
): [string, (value: string) => void] {
  const [value, setValue] = useState(initial);

  useEffect(() => {
    try {
      const saved = (keep === "device" ? localStorage : sessionStorage).getItem(storageKey(key));
      if (saved) setValue(saved);
    } catch {
      /* Sin almacenamiento (modo privado): solo se pierde el borrador. */
    }
  }, [key, keep]);

  const update = (next: string) => {
    setValue(next);
    try {
      const store = keep === "device" ? localStorage : sessionStorage;
      if (next) store.setItem(storageKey(key), next);
      else store.removeItem(storageKey(key));
    } catch {
      /* ídem */
    }
  };

  return [value, update];
}

/** Olvida un borrador ya entregado, sin tocar lo que hay en pantalla. */
export function dropDraft(key: string) {
  try {
    sessionStorage.removeItem(storageKey(key));
    localStorage.removeItem(storageKey(key));
  } catch {
    /* ídem */
  }
}
