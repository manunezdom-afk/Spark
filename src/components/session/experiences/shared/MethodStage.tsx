"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ArrowRight, RefreshCw } from "lucide-react";

import { isNovaOut } from "@/lib/spark/limits";

import { NovaOut } from "@/components/account/NovaOut";
import { Button } from "@/components/ui/button";

import { getEngineTheme } from "@/modules/spark/engines/themes";
import type { LearningEngine, SparkLearningSession, SparkTopic } from "@/modules/spark/types";

import { SessionShell } from "../../SessionShell";
import type { SessionEngine } from "../../useSessionEngine";
import { PhaseHUD, type Phases } from "./PhaseHUD";
import { SessionErrorShell } from "./SessionErrorShell";
import { SessionLoadingShell } from "./SessionLoadingShell";

/**
 * Lo que todos los métodos comparten: cargar, fallar y reintentar, avanzar y
 * terminar con el resultado. Cada método solo pone lo suyo adentro.
 */
export function MethodStage({
  session,
  topics,
  engine,
  phases,
  finished,
  children,
}: {
  session: SparkLearningSession;
  topics: SparkTopic[];
  engine: SessionEngine;
  phases: Phases;
  /** El método llegó a su cierre: ya no queda nada por responder. */
  finished: boolean;
  children: ReactNode;
}) {
  const { status } = engine;
  // Cada turno nuevo cambia lo que hay que mirar.
  const activeRef = useRevealOnChange(engine.turns.length);

  if (status === "completing") {
    return <SessionLoadingShell session={session} topics={topics} evaluating />;
  }
  if (!engine.hasStarted) {
    return status === "error" ? (
      <SessionErrorShell
        session={session}
        topics={topics}
        message={engine.errorMessage}
        onRetry={engine.retry}
      />
    ) : (
      <SessionLoadingShell session={session} topics={topics} />
    );
  }

  return (
    <SessionShell
      engine={session.engine}
      topics={topics}
      hudSlot={<PhaseHUD engine={session.engine} phases={phases} />}
      finishEarly={
        finished
          ? undefined
          : { enabled: engine.hasAnswered && status !== "streaming", onFinish: engine.complete }
      }
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 pb-24 pt-6 md:px-8 md:pt-8">
        <div ref={activeRef} className="flex scroll-mt-32 flex-col gap-5">
          {children}
          {isNovaOut(engine.errorMessage) ? (
            <NovaOut
              message={engine.errorMessage}
              topics={topics}
              saved
              onRetry={status === "error" ? engine.retry : undefined}
            />
          ) : (
            status === "error" && (
              <RetryCard message={engine.errorMessage} onRetry={engine.retry} />
            )
          )}
          {finished && status !== "streaming" && (
            <FinishCard engine={session.engine} onFinish={engine.complete} />
          )}
        </div>
      </div>
    </SessionShell>
  );
}

function RetryCard({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-4 rounded-3xl border border-rose-200 bg-rose-50/80 p-5 sm:flex-row sm:items-center sm:justify-between md:p-6"
    >
      <div className="text-[14px] leading-relaxed text-rose-900">
        <p className="font-semibold">Nova no alcanzó a responder</p>
        <p>{message} Lo que escribiste está guardado.</p>
      </div>
      <Button onClick={onRetry} className="shrink-0">
        <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
        Reintentar
      </Button>
    </div>
  );
}

function FinishCard({ engine, onFinish }: { engine: LearningEngine; onFinish: () => void }) {
  const theme = getEngineTheme(engine);
  return (
    <section
      className="engine-card-rise flex flex-col gap-5 rounded-3xl p-6 text-white shadow-lift sm:flex-row sm:items-center sm:justify-between md:p-8"
      style={{
        background: `radial-gradient(circle at 100% 0%, rgba(255,255,255,0.22), transparent 320px), ${theme.coachGradient}`,
      }}
    >
      <div>
        <h2 className="text-[20px] font-semibold tracking-tight md:text-[22px]">
          Completaste la sesión
        </h2>
        <p className="mt-1 max-w-md text-[14px] leading-relaxed text-white/90">
          Nova calcula tu nota, guarda los errores que salieron y te deja tarjetas para repasar.
        </p>
      </div>
      <Button
        size="lg"
        onClick={onFinish}
        className="shrink-0 bg-white text-ink shadow-soft hover:bg-white hover:opacity-95"
      >
        Ver mi resultado
        <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
      </Button>
    </section>
  );
}

/** Lleva a la vista lo nuevo cuando quedó fuera de la pantalla. */
function useRevealOnChange(key: number) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useRef(key);
  useEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    const target = ref.current?.querySelector<HTMLElement>("[data-active]");
    if (!target?.scrollIntoView) return;
    const { top } = target.getBoundingClientRect();
    if (top < 120 || top > window.innerHeight * 0.55) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [key]);
  return ref;
}
