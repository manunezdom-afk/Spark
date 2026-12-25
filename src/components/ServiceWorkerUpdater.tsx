"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

import { useInstallPrompt, type InstallPromptEvent } from "@/lib/pwa/install";

import { isFocusedRoute } from "@/components/layout/navigation";

/**
 * Mantiene al día la app instalada y guarda el aviso del navegador para
 * instalarla, que se usa después en Cuenta.
 */
export function ServiceWorkerUpdater() {
  const pathname = usePathname();
  const path = useRef(pathname);
  const outdated = useRef(false);

  useEffect(() => {
    path.current = pathname;
    // La versión nueva llegó en mal momento: se carga al cambiar de pantalla.
    if (outdated.current && !isFocusedRoute(pathname)) window.location.reload();
  }, [pathname]);

  useEffect(() => {
    const keepInstallPrompt = (e: Event) => {
      e.preventDefault();
      useInstallPrompt.setState({ event: e as InstallPromptEvent });
    };
    window.addEventListener("beforeinstallprompt", keepInstallPrompt);

    const worker = navigator.serviceWorker as ServiceWorkerContainer | undefined;
    // La primera vez el service worker también «toma el control», pero no hay
    // nada viejo que reemplazar: recargar ahí solo interrumpe.
    let hadWorker = Boolean(worker?.controller);
    const onNewVersion = () => {
      if (!hadWorker) {
        hadWorker = true;
        return;
      }
      if (outdated.current) return;
      outdated.current = true;
      // Si la persona ya tocó algo, recargar le borraría lo que está escribiendo.
      if (isFocusedRoute(path.current) || navigator.userActivation?.hasBeenActive) return;
      window.location.reload();
    };
    worker?.addEventListener("controllerchange", onNewVersion);
    worker?.ready.then((registration) => registration.update()).catch(() => {
      // Sin conexión: se revisa la próxima vez.
    });

    return () => {
      window.removeEventListener("beforeinstallprompt", keepInstallPrompt);
      worker?.removeEventListener("controllerchange", onNewVersion);
    };
  }, []);

  return null;
}
