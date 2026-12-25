"use client";

import { useEffect, useState } from "react";

/** Texto a medio escribir que sobrevive a una recarga accidental. */
export function useDraft(key: string, initial = ""): [string, (value: string) => void] {
  const storageKey = `spark:borrador:${key}`;
  const [value, setValue] = useState(initial);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) setValue(saved);
    } catch {
      /* Sin almacenamiento (modo privado): solo se pierde el borrador. */
    }
  }, [storageKey]);

  const update = (next: string) => {
    setValue(next);
    try {
      if (next) sessionStorage.setItem(storageKey, next);
      else sessionStorage.removeItem(storageKey);
    } catch {
      /* ídem */
    }
  };

  return [value, update];
}
