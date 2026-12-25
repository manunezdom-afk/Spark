"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Hourglass, RefreshCw } from "lucide-react";

import { GUEST_LIMIT_MESSAGE, isLimitMessage } from "@/lib/spark/limits";
import { deckStep, recallStep } from "@/lib/spark/study-plan";

import { StepRow } from "@/components/training/StepRow";
import { Button } from "@/components/ui/button";

import type { SparkTopic } from "@/modules/spark/types";

/**
 * Nova no puede contestar: se acabaron las respuestas del día o no está.
 * Insistir no sirve, así que se ofrece lo que funciona igual sin ella.
 */
export function NovaOut({
  message,
  topics,
  saved = false,
  onRetry,
}: {
  message: string;
  topics: SparkTopic[];
  /** Interrumpe algo ya empezado: hay que decir que no se perdió. */
  saved?: boolean;
  onRetry?: () => void;
}) {
  const [topic] = topics;
  const limit = isLimitMessage(message);
  const ref = useRef<HTMLDivElement>(null);
  // En el teléfono aparece debajo de lo que se estaba escribiendo.
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, []);

  return (
    <div
      ref={ref}
      role="alert"
      className="scroll-mb-48 scroll-mt-32 rounded-3xl border border-amber-200 bg-amber-50 p-5 text-left md:scroll-mb-32 md:p-7"
    >
      <div className="flex items-start gap-3.5">
        <Hourglass className="mt-1 h-5 w-5 shrink-0 text-amber-700" strokeWidth={1.5} aria-hidden />
        <div className="min-w-0 text-[15px] leading-relaxed text-amber-950">
          <h2 className="text-[17px] font-semibold leading-snug tracking-tight">{message}</h2>
          <p className="mt-1">
            {saved && "Tu avance está guardado. "}
            {limit ? "Mientras tanto, esto no gasta ninguna:" : "Mientras vuelve, puedes seguir así:"}
          </p>
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-3">
        {topic && <StepRow step={recallStep(topic)} />}
        <StepRow step={deckStep(topic)} />
      </div>
      {message === GUEST_LIMIT_MESSAGE && (
        <Button asChild className="mt-5">
          <Link href="/login">Crear una cuenta</Link>
        </Button>
      )}
      {!limit && onRetry && (
        <Button variant="outline" className="mt-5" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
          Probar otra vez con Nova
        </Button>
      )}
    </div>
  );
}
