"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

/** Un campo de texto que crece con lo que se escribe y se puede usar de inmediato. */
export function useGrowingField(text: string) {
  const ref = useRef<HTMLTextAreaElement>(null);

  // Con teclado físico se puede escribir de inmediato. En el teléfono no: el
  // teclado taparía la pregunta que se acaba de recibir.
  useEffect(() => {
    if (window.matchMedia?.("(pointer: fine)").matches) ref.current?.focus({ preventScroll: true });
  }, []);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [text]);

  return ref;
}
