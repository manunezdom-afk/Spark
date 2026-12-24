"use client";

import { AlertCircle, Check, Compass, Lightbulb } from "lucide-react";

import { cn } from "@/lib/utils/cn";
import { hexToRgba } from "@/lib/utils/color";

import { Button } from "@/components/ui/button";
import { GradeChip } from "@/components/ui/grade-chip";
import { RichText } from "@/components/ui/rich-text";

import { HINT_MESSAGE } from "@/modules/spark/conversation";
import { getEngineTheme } from "@/modules/spark/engines/themes";
import { averageGrade, readSocratic, SOCRATIC_LAYERS } from "@/modules/spark/progress";
import type { SocraticProgress, SocraticStep } from "@/modules/spark/progress";
import type { SparkLearningSession, SparkSessionTurn, SparkTopic } from "@/modules/spark/types";

import { useSessionEngine } from "../useSessionEngine";
import { AnswerBox } from "./shared/AnswerBox";
import { ChallengeCard } from "./shared/ChallengeCard";
import { MethodStage } from "./shared/MethodStage";
import { PastSteps } from "./shared/PastSteps";
import { PendingReply } from "./shared/PendingReply";

const LAYER_GUIDE = [
  "Di por qué ocurre, con tus palabras.",
  "Busca la causa detrás de la causa.",
  "Piensa cuándo tu explicación deja de servir.",
  "Junta todo en una sola regla.",
];

const engineTheme = getEngineTheme("socratic");

/** Preguntas guiadas: cuatro capas de «por qué», cada una más honda. */
export function GuidedQuestionsExperience({
  session,
  topics,
  initialTurns,
}: {
  session: SparkLearningSession;
  topics: SparkTopic[];
  initialTurns: SparkSessionTurn[];
}) {
  const engine = useSessionEngine({ session, initialTurns });
  const { steps, open, closing } = readSocratic(engine.turns);
  const average = averageGrade(steps.map((s) => s.grade));
  const busy = engine.status === "streaming";
  // Mientras Nova contesta una pista, la pregunta sigue en pantalla.
  const layer = open?.layer ?? Math.min(steps.length + 1, SOCRATIC_LAYERS.length);

  return (
    <MethodStage
      session={session}
      topics={topics}
      engine={engine}
      finished={closing !== null}
      phases={{
        labels: SOCRATIC_LAYERS,
        current: closing ? SOCRATIC_LAYERS.length : layer - 1,
        badge: average !== null ? `Promedio ${average}` : null,
      }}
    >
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_280px] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-5">
          <PastSteps
            engine="socratic"
            steps={steps.map((step) => ({
              kicker: SOCRATIC_LAYERS[step.layer - 1] ?? `Capa ${step.layer}`,
              title: step.question,
              answer: step.answer,
              grade: step.grade,
              note: step.note,
            }))}
          />

          <div data-active className="scroll-mt-32">
            {closing ? (
              <Closing closing={closing} last={steps.at(-1)} />
            ) : open ? (
              <ChallengeCard
                engine="socratic"
                label="Nova pregunta"
                aside={<LastGrade step={steps.at(-1)} />}
              >
                {open.intro && (
                  <RichText text={open.intro} className="mb-3 text-[15px] text-ink-secondary" />
                )}
                <h2 className="text-[20px] font-semibold leading-snug tracking-tight text-ink md:text-[23px]">
                  {open.question}
                </h2>
                {open.hint && (
                  <div className="engine-card-rise mt-4 flex gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-[14px] text-amber-900">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <RichText text={open.hint} />
                  </div>
                )}
                <AnswerBox
                  engine="socratic"
                  draftKey={`${session.id}:${steps.length}`}
                  label="Tu razonamiento"
                  placeholder={LAYER_GUIDE[open.layer - 1]}
                  cta="Responder"
                  busy={busy}
                  onSubmit={engine.send}
                  secondary={
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={busy || engine.status === "error"}
                      onClick={() => void engine.send(HINT_MESSAGE)}
                    >
                      <Lightbulb className="h-4 w-4" strokeWidth={1.5} />
                      {open.hint ? "Otra pista" : "Dame una pista"}
                    </Button>
                  }
                />
              </ChallengeCard>
            ) : (
              busy && (
                <PendingReply
                  engine="socratic"
                  answer={engine.pending}
                  streamingText={engine.streamingText}
                />
              )
            )}
          </div>
        </div>

        <aside className="hidden lg:sticky lg:top-36 lg:block">
          <DepthSphere steps={steps} current={closing ? null : layer} />
        </aside>
      </div>
    </MethodStage>
  );
}

function LastGrade({ step }: { step: SocraticStep | undefined }) {
  if (!step || step.grade === null) return null;
  return <GradeChip score={step.grade} label="Tu respuesta anterior" />;
}

function Closing({
  closing,
  last,
}: {
  closing: NonNullable<SocraticProgress["closing"]>;
  last: SocraticStep | undefined;
}) {
  return (
    <ChallengeCard engine="socratic" label="Lo que construiste" aside={<LastGrade step={last} />}>
      {closing.summary && (
        <blockquote className="flex gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 md:p-5">
          <Compass className="mt-1 h-5 w-5 shrink-0 text-emerald-700" strokeWidth={1.5} />
          <p className="text-[18px] font-semibold leading-snug tracking-tight text-ink md:text-[20px]">
            {closing.summary}
          </p>
        </blockquote>
      )}
      {closing.text && (
        <RichText text={closing.text} className="mt-4 text-[15px] text-ink-secondary" />
      )}
      {closing.gaps.length > 0 && (
        <div className="mt-5">
          <h3 className="mb-2 flex items-center gap-2 text-[14px] font-semibold text-ink">
            <AlertCircle className="h-4 w-4" strokeWidth={1.5} style={{ color: engineTheme.accent }} />
            Lo que te falta reforzar
          </h3>
          <ul className="flex flex-col gap-2">
            {closing.gaps.map((gap) => (
              <li
                key={gap}
                className="border-l-2 py-0.5 pl-3 text-[14px] leading-relaxed text-ink-secondary"
                style={{ borderColor: hexToRgba(engineTheme.accent, 0.4) }}
              >
                {gap}
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChallengeCard>
  );
}

const RINGS = ["h-52 w-52", "h-40 w-40", "h-28 w-28", "h-14 w-14"];

/** Cada capa respondida cierra un anillo, de afuera hacia el centro. */
function DepthSphere({ steps, current }: { steps: SocraticStep[]; current: number | null }) {
  const { accent, stageGlow } = engineTheme;
  return (
    <div className="glass-card flex flex-col items-center rounded-3xl p-6">
      <div aria-hidden className="relative flex h-56 w-56 items-center justify-center">
        <span className="absolute inset-0 opacity-50 blur-2xl" style={{ background: stageGlow }} />
        {RINGS.map((size, i) => {
          const layer = i + 1;
          const done = steps.some((s) => s.layer === layer);
          const active = current === layer;
          return (
            <span
              key={size}
              className={cn(
                "absolute rounded-full border-2 transition-all duration-700",
                size,
                active && "animate-[spin_16s_linear_infinite] border-dashed",
                !active && !done && "border-dotted",
              )}
              style={{
                borderColor: done || active ? accent : "rgba(0,0,0,0.1)",
                background: done ? hexToRgba(accent, 0.09) : undefined,
                boxShadow: active ? `0 0 20px ${hexToRgba(accent, 0.28)}` : undefined,
              }}
            />
          );
        })}
        <span
          className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-[15px] font-semibold text-white shadow-soft"
          style={{ background: engineTheme.coachGradient }}
        >
          {current ?? <Check className="h-5 w-5" strokeWidth={1.5} />}
        </span>
      </div>
      <ol className="mt-5 flex w-full flex-col gap-1">
        {SOCRATIC_LAYERS.map((label, i) => {
          const layer = i + 1;
          const step = steps.find((s) => s.layer === layer);
          return (
            <li
              key={label}
              aria-current={current === layer ? "step" : undefined}
              className={cn(
                "flex h-9 items-center justify-between rounded-xl px-3 text-[13px]",
                current === layer ? "font-semibold text-ink" : "text-ink-secondary",
              )}
              style={{
                background: current === layer ? hexToRgba(accent, 0.1) : undefined,
              }}
            >
              <span>
                {layer}. {label}
              </span>
              {typeof step?.grade === "number" ? (
                <GradeChip score={step.grade} />
              ) : (
                step && <Check className="h-4 w-4 text-emerald-700" strokeWidth={1.5} />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
