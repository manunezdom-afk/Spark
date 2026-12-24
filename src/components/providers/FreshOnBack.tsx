"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * Al volver atrás, Next muestra la pantalla tal como se dejó: sin el tema recién
 * creado, o con la sesión que acabas de terminar todavía pendiente. Se deja así,
 * porque aparece al instante, y enseguida se pone al día.
 */
export function FreshOnBack() {
  const router = useRouter();
  const pathname = usePathname();
  const cameBack = useRef(false);

  useEffect(() => {
    const mark = () => {
      cameBack.current = true;
    };
    window.addEventListener("popstate", mark);
    return () => window.removeEventListener("popstate", mark);
  }, []);

  // Después de que la pantalla ya cambió: antes, la haría esperar.
  useEffect(() => {
    if (!cameBack.current) return;
    cameBack.current = false;
    router.refresh();
  }, [pathname, router]);

  return null;
}
