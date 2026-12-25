"use client";

import type { ReactNode } from "react";

/**
 * Va entre `<main>` y la pantalla. Sin él, si el código de la pantalla llega
 * justo mientras React toma la página, React pierde el lugar, descarta lo que
 * mandó el servidor y dibuja todo otra vez.
 */
export function PageSlot({ children }: { children: ReactNode }) {
  return children;
}
