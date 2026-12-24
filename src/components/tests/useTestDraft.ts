"use client";

import { useEffect, useRef, useState } from "react";

import type { TestAnswer } from "@/modules/spark/types";

interface Draft {
  answers: Record<number, TestAnswer>;
  /** Cuándo se acaba el tiempo (ms). null = sin reloj. */
  endsAt: number | null;
}

const EMPTY: Draft = { answers: {}, endsAt: null };

/**
 * Las respuestas y el reloj de una prueba en curso. Se guardan en el
 * dispositivo: cerrar o recargar la página no borra lo respondido.
 */
export function useTestDraft(sessionId: string) {
  const key = `spark:prueba:${sessionId}`;
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const loaded = useRef(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) setDraft({ ...EMPTY, ...(JSON.parse(saved) as Partial<Draft>) });
    } catch {
      /* Sin almacenamiento, o guardado ilegible: se empieza en blanco. */
    }
    loaded.current = true;
  }, [key]);

  useEffect(() => {
    if (!loaded.current || draft === EMPTY) return;
    try {
      localStorage.setItem(key, JSON.stringify(draft));
    } catch {
      /* ídem */
    }
  }, [key, draft]);

  return {
    ...draft,
    answer: (answer: TestAnswer) =>
      setDraft((prev) => ({ ...prev, answers: { ...prev.answers, [answer.question_id]: answer } })),
    setEndsAt: (endsAt: number | null) => setDraft((prev) => ({ ...prev, endsAt })),
    clear: () => {
      try {
        localStorage.removeItem(key);
      } catch {
        /* ídem */
      }
    },
  };
}
