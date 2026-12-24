"use client";

import { useEffect, useReducer } from "react";

/** Una pantalla nueva o el código que la dibuja. */
const SCREEN_FILES = /[?&]_rsc=|\/_next\/static\/chunks\//;

/** Después de que llega: enseguida, y otra vez por si el equipo es lento. */
const NUDGES = [100, 400, 1200];

/**
 * El React que trae Next 15 a veces pierde el aviso de que la pantalla nueva ya
 * llegó, y tocar un enlace no hace nada hasta el toque siguiente. Cualquier
 * actualización lo destraba, así que se hace una vacía al terminar de cargar.
 * Next 16 ya trae el arreglo: al subir de versión, esto se puede quitar.
 */
export function NavigationNudge() {
  const [, nudge] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    if (!("PerformanceObserver" in window)) return;
    let timers: number[] = [];
    const cancel = () => timers.forEach((id) => window.clearTimeout(id));
    const observer = new PerformanceObserver((list) => {
      if (!list.getEntries().some(({ name }) => SCREEN_FILES.test(name))) return;
      cancel();
      timers = NUDGES.map((ms) => window.setTimeout(nudge, ms));
    });
    observer.observe({ type: "resource" });
    return () => {
      observer.disconnect();
      cancel();
    };
  }, []);

  return null;
}
