import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { GradeChip } from "@/components/ui/grade-chip";
import { RichText } from "@/components/ui/rich-text";

import { getEngineTheme } from "@/modules/spark/engines/themes";
import { messageBody, messageTag } from "@/modules/spark/progress";
import type { LearningEngine } from "@/modules/spark/types";

export interface PastStep {
  kicker: string;
  /** Lo que se le pidió: la pregunta, la decisión o la conexión. */
  title: string;
  /** Lo que dijo Nova antes de pedirlo. */
  context?: string | null;
  /** Mensaje tal como se envió; la jugada elegida se muestra aparte. */
  answer: string | null;
  grade?: number | null;
  /** Dato corto cuando el método no usa notas («Sólida»). */
  tag?: string | null;
  note?: ReactNode;
}

/** Lo ya respondido: plegado, para volver a mirarlo sin perder el hilo. */
export function PastSteps({ engine, steps }: { engine: LearningEngine; steps: PastStep[] }) {
  if (!steps.length) return null;
  const theme = getEngineTheme(engine);
  return (
    <ol className="flex flex-col gap-2">
      {steps.map((step, i) => (
        <li key={i}>
          <details className="group rounded-2xl border border-black/[0.06] bg-white/70 transition-colors open:bg-white">
            <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3 [&::-webkit-details-marker]:hidden">
              <span className="shrink-0 text-[12px] font-semibold" style={{ color: theme.ink }}>
                {step.kicker}
              </span>
              <span className="min-w-0 flex-1 truncate text-[13px] text-ink-secondary">
                {step.title}
              </span>
              {typeof step.grade === "number" && <GradeChip score={step.grade} />}
              {step.tag && (
                <span className="shrink-0 rounded-full border border-black/[0.08] bg-white px-2.5 py-0.5 text-[12px] font-medium text-ink-secondary">
                  {step.tag}
                </span>
              )}
              <ChevronDown
                className="h-4 w-4 shrink-0 text-ink-tertiary transition-transform group-open:rotate-180"
                strokeWidth={1.5}
              />
            </summary>
            <div className="flex flex-col gap-3 px-4 pb-4 text-[14px] leading-relaxed">
              {step.context && <RichText text={step.context} className="text-ink-secondary" />}
              <p className="font-medium text-ink">{step.title}</p>
              {step.answer && (
                <p
                  className="whitespace-pre-wrap border-l-2 pl-3 text-ink-secondary"
                  style={{ borderColor: theme.accent }}
                >
                  {messageTag(step.answer) && (
                    <span className="block font-semibold capitalize text-ink">
                      {messageTag(step.answer)}
                    </span>
                  )}
                  {messageBody(step.answer)}
                </p>
              )}
              {step.note && <div className="text-[13px] text-ink-secondary">{step.note}</div>}
            </div>
          </details>
        </li>
      ))}
    </ol>
  );
}
