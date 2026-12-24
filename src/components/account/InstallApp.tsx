"use client";

import { useEffect, useState } from "react";
import { Download, Share } from "lucide-react";

import { useInstallPrompt } from "@/lib/pwa/install";

import { Button } from "@/components/ui/button";

/** Instalar Spark como app. No aparece si ya está instalada o no se puede. */
export function InstallApp() {
  const event = useInstallPrompt((s) => s.event);
  const [iphone, setIphone] = useState(false);

  useEffect(() => {
    const installed = window.matchMedia("(display-mode: standalone)").matches;
    setIphone(!installed && /iPhone|iPad|iPod/.test(navigator.userAgent));
  }, []);

  if (!event && !iphone) return null;
  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-soft sm:flex-row sm:items-center sm:justify-between md:p-6">
      <div>
        <h2 className="text-[17px] font-semibold tracking-tight text-ink">Lleva Spark como app</h2>
        <p className="mt-1 text-[14px] leading-relaxed text-ink-secondary">
          {event ? (
            "Se abre desde tu pantalla de inicio, sin pestañas."
          ) : (
            <>
              En Safari toca Compartir{" "}
              <Share className="inline h-4 w-4 align-[-3px]" strokeWidth={1.5} aria-hidden /> y luego
              «Añadir a pantalla de inicio».
            </>
          )}
        </p>
      </div>
      {event && (
        <Button
          variant="outline"
          onClick={() => {
            void event.prompt();
            useInstallPrompt.setState({ event: null });
          }}
        >
          <Download className="h-4 w-4" strokeWidth={1.5} />
          Instalar
        </Button>
      )}
    </section>
  );
}
