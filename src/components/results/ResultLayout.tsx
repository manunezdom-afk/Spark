import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Check, CircleAlert, Clock, Flame } from "lucide-react";

import type { Idea } from "@/lib/spark/recall";
import type { SessionResult } from "@/lib/spark/session-result";
import { stepKey } from "@/lib/spark/study-plan";
import { cn } from "@/lib/utils/cn";
import { gradeTone, type GradeTone } from "@/lib/utils/grade";

import { BackLink } from "@/components/layout/BackLink";
import { ChallengeCard } from "@/components/session/experiences/shared/ChallengeCard";
import { StepRow } from "@/components/training/StepRow";
import { RichText } from "@/components/ui/rich-text";

import { usesNova } from "@/modules/spark/engines/catalog";
import { ERROR_TYPE_LABELS } from "@/modules/spark/engines/error-types";
import type { DetectedError, SparkLearningSession } from "@/modules/spark/types";

import { ResultHero, type ResultChip } from "./ResultHero";
import { MasteryChanges } from "./MasteryChanges";

/**
 * Resultado de una sesión o una prueba: la nota, por qué, qué cambió y qué
 * conviene hacer ahora.
 */
export function ResultLayout({
  session,
  result,
  score,
  chips = [],
  repeat,
  children,
}: {
  session: SparkLearningSession;
  result: SessionResult;
  score: number;
  /** Datos propios de cada pantalla, antes del tiempo y la racha. */
  chips?: ResultChip[];
  /** Acción para volver a intentarlo. */
  repeat: ReactNode;
  /** Va al final, a todo el ancho (la revisión de una prueba). */
  children?: ReactNode;
}) {
  const { topics, payload, minutes, streak, mastery, errors, next } = result;
  const breakdown = payload?.type === "score" ? payload.breakdown : [];
  const ideas = payload?.type === "score" ? (payload.ideas ?? []) : [];
  // En una prueba, los fallos se ven completos en la revisión.
  const showErrors = payload?.type === "score" && errors.length > 0;
  const part = topics.length === 1 ? topics[0].part : undefined;
  const ideaTitles =
    session.engine === "cloze"
      ? { missed: "Lo que costó", remembered: "Lo que salió a la primera" }
      : { missed: "Lo que faltó", remembered: "Lo que recordaste" };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 md:p-12">
      <BackLink href="/dashboard" className="mb-5">
        Hoy
      </BackLink>

      <ResultHero
        engine={session.engine}
        score={score}
        subject={topics.map((t) => t.title).join(" · ") || "Tema borrado"}
        chips={[
          ...chips,
          ...(part
            ? [
                {
                  icon: <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />,
                  text: `Parte ${part.number} de ${part.total}`,
                },
              ]
            : []),
          {
            icon: <Clock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />,
            text: `${minutes} min`,
          },
          ...(streak > 0
            ? [
                {
                  icon: <Flame className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />,
                  text: `${streak} ${streak === 1 ? "día" : "días"} de racha`,
                },
              ]
            : []),
        ]}
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <ChallengeCard
            engine={session.engine}
            label={usesNova(session.engine) ? "Comentario de Nova" : "Cómo te fue"}
          >
            <RichText
              text={session.feedback || payload?.feedback || "Esta sesión no guardó comentario."}
              className="text-[16px] text-ink"
            />
            {breakdown.length > 0 && (
              <ul className="mt-6 flex flex-col gap-4 border-t border-black/[0.06] pt-5">
                {breakdown.map(({ criterion, value }) => (
                  <li key={criterion}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[14px]">
                      <span className="font-medium text-ink">{criterion}</span>
                      <span className="font-semibold text-ink-secondary">{value}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-black/[0.06]">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${value}%`, background: BAR_COLOR[gradeTone(value)] }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </ChallengeCard>
          {showErrors && <ErrorList errors={errors} />}
          <IdeaList title={ideaTitles.missed} ideas={ideas.filter((i) => !i.remembered)} />
          <IdeaList title={ideaTitles.remembered} ideas={ideas.filter((i) => i.remembered)} done />
        </div>

        <aside className="flex min-w-0 flex-col gap-6">
          <section>
            <h2 className="mb-3 text-[17px] font-semibold tracking-tight text-ink">Qué sigue</h2>
            {part && (
              <p className="-mt-1.5 mb-3 text-[14px] leading-snug text-ink-secondary">
                {part.number < part.total
                  ? `La próxima sesión sigue con la parte ${part.number + 1} de tus apuntes`
                  : "Ya pasaste por todos tus apuntes. La próxima sesión vuelve al principio"}
                : «{part.next}».
              </p>
            )}
            <div className="flex flex-col gap-3">
              {next.map((step, i) => (
                <StepRow key={stepKey(step)} step={step} emphasis={i === 0} narrow />
              ))}
              {repeat}
            </div>
          </section>
          {mastery.length > 0 && <MasteryChanges rows={mastery} />}
        </aside>
      </div>

      {children}
    </div>
  );
}

const BAR_COLOR: Record<GradeTone, string> = {
  high: "#10B981",
  mid: "#F59E0B",
  low: "#F43F5E",
};

/** Las ideas de los apuntes, en De memoria y Completar. */
function IdeaList({ title, ideas, done = false }: { title: string; ideas: Idea[]; done?: boolean }) {
  if (!ideas.length) return null;
  return (
    <section className="rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-soft md:p-7">
      <h2 className="flex items-baseline justify-between gap-3 text-[17px] font-semibold tracking-tight text-ink">
        {title}
        <span className="text-[14px] font-medium text-ink-secondary">{ideas.length}</span>
      </h2>
      <ul className="mt-4 flex flex-col gap-3">
        {ideas.map(({ text }) => (
          <li key={text} className="flex items-start gap-3 text-[15px] leading-relaxed text-ink">
            <span
              aria-hidden
              className={cn(
                "mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                done ? "bg-emerald-600 text-white" : "border-2 border-black/[0.14]",
              )}
            >
              {done && <Check className="h-3.5 w-3.5" strokeWidth={1.5} />}
            </span>
            <span className="min-w-0 break-words">{text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ErrorList({ errors }: { errors: DetectedError[] }) {
  return (
    <section className="rounded-3xl border border-amber-300/50 bg-amber-50/60 p-5 md:p-7">
      <div className="flex items-start justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold tracking-tight text-ink">
          <CircleAlert className="h-5 w-5 text-amber-700" strokeWidth={1.5} aria-hidden />
          Lo que se te escapó
        </h2>
        <Link
          href="/errors"
          className="inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold text-amber-800 hover:underline"
        >
          Todos
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
        </Link>
      </div>
      <ul className="mt-4 flex flex-col divide-y divide-amber-900/10">
        {errors.map((error, i) => (
          <li key={i} className="py-3 first:pt-0 last:pb-0">
            <p className="text-[12px] font-semibold text-amber-800">{ERROR_TYPE_LABELS[error.type]}</p>
            <p className="mt-0.5 text-[15px] leading-snug text-ink">{error.description}</p>
            {error.example && (
              <p className="mt-1 text-[13px] leading-snug text-ink-secondary">{error.example}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
