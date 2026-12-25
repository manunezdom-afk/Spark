"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

import { ENGINE_LABELS } from "@/modules/spark/engines/catalog";
import { getEngineTheme } from "@/modules/spark/engines/themes";
import type { NotesPart } from "@/modules/spark/material";
import type { LearningEngine, TopicInfo } from "@/modules/spark/types";

/** Va primero: en un teléfono, el nombre del tema se corta. */
const partLabel = ({ number, total }: NotesPart) => `Parte ${number} de ${total} · `;

/**
 * Marco común de una sesión: cabecera con el método y el tema, avance y
 * salida. Lo de adentro lo decide cada método.
 */
export function SessionShell({
  engine,
  topics,
  hudSlot,
  finishEarly,
  children,
}: {
  engine: LearningEngine;
  topics: TopicInfo[];
  hudSlot?: ReactNode;
  /** Terminar antes de completar el método. Sin valor, no se ofrece. */
  finishEarly?: { enabled: boolean; onFinish: () => void };
  children: ReactNode;
}) {
  const theme = getEngineTheme(engine);
  const Icon = theme.Icon;
  const [confirming, setConfirming] = useState(false);

  return (
    <div
      className="relative flex min-h-screen flex-col overflow-x-clip"
      style={{ "--engine-accent": theme.accent } as React.CSSProperties}
    >
      {/* Atmósfera del método: un resplandor de su color detrás de todo */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 h-[520px] w-[900px] max-w-[160vw] -translate-x-1/2 -translate-y-1/3 opacity-40 blur-3xl"
        style={{ background: theme.stageGlow }}
      />

      <header className="sticky top-0 z-30 border-b border-black/[0.05] bg-background/90 backdrop-blur-xl">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{ background: theme.headerGradient }}
        />
        <div className="relative mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 md:px-8">
          <Link
            href="/dashboard"
            aria-label="Salir. Tu avance queda guardado."
            title="Tu avance queda guardado"
            className="hit-area -ml-1 inline-flex items-center gap-1 rounded-full py-2 pr-2 text-[13px] font-medium text-ink-secondary transition-colors hover:text-ink"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
            <span className="hidden sm:inline">Salir</span>
          </Link>

          <span
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-soft"
            style={{ background: theme.coachGradient }}
          >
            <Icon className="h-4 w-4" strokeWidth={1.5} />
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-[14px] font-semibold text-ink">{ENGINE_LABELS[engine]}</div>
            <div className="truncate text-[12px] text-ink-secondary">
              {topics.length === 1 && topics[0].part && partLabel(topics[0].part)}
              {topics.map((t) => t.title).join(" · ")}
            </div>
          </div>

          {finishEarly && (
            <Button
              size="sm"
              variant="outline"
              disabled={!finishEarly.enabled}
              title={finishEarly.enabled ? undefined : "Responde al menos una vez para poder terminar"}
              onClick={() => setConfirming(true)}
            >
              Terminar
            </Button>
          )}
        </div>
        {hudSlot && (
          <div className="relative mx-auto w-full max-w-6xl px-4 pb-3 md:px-8">{hudSlot}</div>
        )}
      </header>

      <main className="relative flex-1">{children}</main>

      {finishEarly && (
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title="¿Terminar antes?"
          description="Todavía te quedan pasos. Nova evaluará solo lo que llevas y la sesión se cerrará. Si prefieres seguir después, sal: tu avance queda guardado."
          confirmLabel="Terminar y evaluar"
          onConfirm={() => {
            setConfirming(false);
            finishEarly.onFinish();
          }}
        />
      )}
    </div>
  );
}
