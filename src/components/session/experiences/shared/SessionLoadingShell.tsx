"use client";

import { hexToRgba } from "@/lib/utils/color";

import { ENGINE_LABELS } from "@/modules/spark/engines/catalog";
import { getEngineTheme } from "@/modules/spark/engines/themes";
import type { LearningEngine, SparkLearningSession, TopicInfo } from "@/modules/spark/types";

import { SessionShell } from "../../SessionShell";

/**
 * Espera a pantalla completa: mientras Nova prepara la apertura y, al final,
 * mientras evalúa. No muestra el texto a medio escribir.
 */
export function SessionLoadingShell({
  session,
  topics,
  evaluating = false,
}: {
  session: SparkLearningSession;
  topics: TopicInfo[];
  evaluating?: boolean;
}) {
  const theme = getEngineTheme(session.engine);
  const Icon = theme.Icon;

  return (
    <SessionShell engine={session.engine} topics={topics}>
      <div
        role="status"
        className="mx-auto flex min-h-[70vh] w-full max-w-xl flex-col items-center justify-center px-6 py-12 text-center"
      >
        <div className="relative mb-8 h-28 w-28" aria-hidden>
          <span
            className="absolute -inset-10 rounded-full opacity-60 blur-2xl"
            style={{ background: theme.stageGlow }}
          />
          <span
            className="absolute inset-0 animate-[spin_9s_linear_infinite] rounded-full border-2 border-dashed"
            style={{ borderColor: hexToRgba(theme.accent, 0.45) }}
          />
          <span
            className="absolute inset-3 animate-[spin_6s_linear_infinite_reverse] rounded-full border border-dashed"
            style={{ borderColor: hexToRgba(theme.accent, 0.35) }}
          />
          <span
            className="animate-brand-pulse absolute inset-6 inline-flex items-center justify-center rounded-full text-white shadow-lift"
            style={{ background: theme.coachGradient }}
          >
            <Icon className="h-7 w-7" strokeWidth={1.5} />
          </span>
        </div>
        <p className="mb-2 text-[13px] font-semibold" style={{ color: theme.ink }}>
          {ENGINE_LABELS[session.engine]}
        </p>
        <h2 className="mb-2 text-[24px] font-semibold leading-tight tracking-tight text-ink md:text-[28px]">
          {evaluating ? "Preparando tu resultado…" : "Preparando tu sesión…"}
        </h2>
        <p className="max-w-md text-[15px] leading-relaxed text-ink-secondary">
          {evaluating
            ? "Nova está releyendo tus respuestas para ponerte nota y armar tu repaso."
            : LOADING_COPY[session.engine]}
        </p>
      </div>
    </SessionShell>
  );
}

const LOADING_COPY: Record<LearningEngine, string> = {
  socratic: "Construyendo las preguntas que te van a llevar al porqué.",
  feynman: "Un niño muy curioso se está sentando a escucharte.",
  contrast: "Buscando las dos ideas que más se confunden y armando casos para distinguirlas.",
  recall: "Guardando lo que recordaste.",
  cloze: "Guardando lo que completaste.",
  practice: "Resolviendo un ejemplo y preparando ejercicios parecidos para ti.",
  oral: "Eligiendo preguntas que cubran lo importante de tu material.",
  debugger: "Plantando los errores en un texto creíble. Tu trabajo: cazarlos.",
  devils_advocate: "Afilando las objeciones para probar tu postura.",
  bridge_builder: "Mapeando los conceptos para encontrar conexiones que no son obvias.",
  roleplay: "Armando la escena. En un momento entras al caso.",
  test_alternativas: "Preparando las preguntas de tu prueba.",
  test_desarrollo: "Preparando las preguntas de tu prueba.",
};
