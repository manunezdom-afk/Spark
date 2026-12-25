"use client";

import Link from "next/link";
import { RefreshCw, WifiOff } from "lucide-react";

import { isNovaOut } from "@/lib/spark/limits";

import { NovaOut } from "@/components/account/NovaOut";
import { Button } from "@/components/ui/button";

import { getEngineTheme } from "@/modules/spark/engines/themes";
import type { SparkLearningSession, SparkTopic } from "@/modules/spark/types";

import { SessionShell } from "../../SessionShell";

/** Falló la primera respuesta de Nova: todavía no hay nada que mostrar. */
export function SessionErrorShell({
  session,
  topics,
  message,
  onRetry,
}: {
  session: SparkLearningSession;
  topics: SparkTopic[];
  message: string | null;
  onRetry: () => void;
}) {
  const theme = getEngineTheme(session.engine);
  if (isNovaOut(message)) {
    return (
      <SessionShell engine={session.engine} topics={topics}>
        <div className="mx-auto w-full max-w-2xl px-4 py-8 md:py-12">
          <NovaOut message={message} topics={topics} onRetry={onRetry} />
        </div>
      </SessionShell>
    );
  }
  return (
    <SessionShell engine={session.engine} topics={topics}>
      <div
        role="alert"
        className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col items-center justify-center px-6 py-12 text-center"
      >
        <span className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50">
          <WifiOff className="h-6 w-6 text-rose-700" strokeWidth={1.5} />
        </span>
        <h2 className="mb-2 text-[22px] font-semibold leading-tight tracking-tight text-ink">
          Nova no pudo empezar la sesión
        </h2>
        <p className="mb-7 text-[14px] leading-relaxed text-ink-secondary">
          {message ?? "La conexión falló."} Tu sesión sigue aquí: puedes intentarlo de nuevo.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={onRetry} className="text-white" style={{ background: theme.coachGradient }}>
            <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
            Reintentar
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard">Volver al inicio</Link>
          </Button>
        </div>
      </div>
    </SessionShell>
  );
}
