import { Fragment, type ReactNode } from "react";

import { GradeChip } from "@/components/ui/grade-chip";
import { RichText } from "@/components/ui/rich-text";

import { getEngineTheme } from "@/modules/spark/engines/themes";
import { averageGrade, type Round, type Rounds } from "@/modules/spark/progress";
import type {
  OralPayload,
  PracticePayload,
  SparkLearningSession,
  TopicInfo,
} from "@/modules/spark/types";

import type { SessionEngine } from "../../useSessionEngine";
import { ChallengeCard } from "./ChallengeCard";
import { MethodStage } from "./MethodStage";
import { PastSteps } from "./PastSteps";
import { PendingReply } from "./PendingReply";

type RoundPayload = PracticePayload | OralPayload;

/**
 * Los métodos que avanzan de a uno: Nova pide algo, corrige lo que respondiste
 * y pide lo siguiente. Aquí va lo común; cada método pone lo que se responde.
 */
export function RoundsStage<P extends RoundPayload>({
  session,
  topics,
  engine,
  rounds,
  labels,
  asked,
  solution,
  solutionTitle,
  children,
  aside,
}: {
  session: SparkLearningSession;
  topics: TopicInfo[];
  engine: SessionEngine;
  rounds: Rounds<P>;
  /** Nombre de cada paso. */
  labels: readonly string[];
  /** Lo que se pidió, de su bloque. */
  asked: (payload: P) => string | null;
  /** Lo que había que responder, punto por punto. */
  solution: (payload: P) => string[];
  solutionTitle: string;
  /** El paso que espera respuesta. */
  children: (open: Round<P>) => ReactNode;
  aside: (grades: (number | null)[], current: number) => ReactNode;
}) {
  const { past, open, closed } = rounds;
  const grades = past.map((round) => round.review?.payload?.prior_grade ?? null);
  const average = averageGrade(grades);
  // Mientras Nova corrige, el paso sigue siendo el que se respondió.
  const current = closed ? labels.length : Math.max(0, (open?.number ?? past.length) - 1);
  const last = past.at(-1);
  const review = (round: Round<P>) => (
    <Review
      text={round.review?.text ?? ""}
      title={solutionTitle}
      points={round.review?.payload ? solution(round.review.payload) : []}
    />
  );

  return (
    <MethodStage
      session={session}
      topics={topics}
      engine={engine}
      finished={closed}
      phases={{ labels, current, badge: average !== null ? `Promedio ${average}` : null }}
    >
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_280px] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-5">
          <PastSteps
            engine={session.engine}
            steps={past.map((round, i) => ({
              kicker: labels[i] ?? "",
              title: (round.asked && asked(round.asked)) || round.text,
              answer: round.answer,
              grade: grades[i],
              // La última corrección está abierta, justo debajo.
              note: round === last ? null : review(round),
            }))}
          />

          <div data-active className="flex scroll-mt-32 flex-col gap-5">
            {/* Si el turno llegó sin su bloque, todo su texto va en el paso abierto. */}
            {last?.review && !(open && !open.asked) && (
              <ChallengeCard
                key={past.length}
                engine={session.engine}
                label={closed ? "Corrección y balance" : "Corrección"}
                aside={<LastGrade grade={grades.at(-1) ?? null} />}
              >
                {review(last)}
              </ChallengeCard>
            )}
            {open && <Fragment key={open.number}>{children(open)}</Fragment>}
            {!open && !closed && engine.status === "streaming" && (
              <PendingReply
                engine={session.engine}
                answer={engine.pending}
                streamingText={engine.streamingText}
              />
            )}
          </div>
        </div>

        <aside className="hidden lg:sticky lg:top-36 lg:block">{aside(grades, current)}</aside>
      </div>
    </MethodStage>
  );
}

function LastGrade({ grade }: { grade: number | null }) {
  return grade === null ? null : <GradeChip score={grade} label="Tu respuesta" />;
}

function Review({ text, title, points }: { text: string; title: string; points: string[] }) {
  return (
    <div className="flex flex-col gap-4">
      {text && <RichText text={text} className="text-[15px] text-ink-secondary" />}
      {points.length > 0 && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
          <p className="mb-2 text-[13px] font-semibold text-emerald-800">{title}</p>
          <StepList items={points} />
        </div>
      )}
    </div>
  );
}

/** Pasos numerados, uno por línea. */
export function StepList({ items }: { items: string[] }) {
  return (
    <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[15px] leading-relaxed text-ink marker:text-[13px] marker:font-semibold marker:text-ink-tertiary">
      {items.map((item, i) => (
        <li key={i} className="whitespace-pre-wrap break-words pl-1">
          {item}
        </li>
      ))}
    </ol>
  );
}

/** Los pasos de la sesión y cómo salió cada uno. */
export function RoundsPanel({
  engine,
  title,
  labels,
  grades,
  current,
}: {
  engine: SparkLearningSession["engine"];
  title: string;
  labels: readonly string[];
  grades: (number | null)[];
  current: number;
}) {
  const theme = getEngineTheme(engine);
  const { Icon } = theme;
  return (
    <div className="glass-card rounded-3xl p-5">
      <p className="flex items-center gap-2 text-[14px] font-semibold text-ink">
        <span
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-soft"
          style={{ background: theme.coachGradient }}
        >
          <Icon className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        </span>
        {title}
      </p>
      <ol className="mt-4 flex flex-col">
        {labels.map((label, i) => {
          const grade = grades[i];
          const state = i < current ? "done" : i === current ? "current" : "next";
          return (
            <li
              key={label}
              aria-current={state === "current" ? "step" : undefined}
              className="relative flex min-h-[46px] items-center gap-3 text-[13px]"
            >
              {i < labels.length - 1 && (
                <span
                  aria-hidden
                  className="absolute left-[5px] top-1/2 h-full w-0.5"
                  style={{ background: state === "done" ? theme.accent : "rgba(0,0,0,0.08)" }}
                />
              )}
              <span
                aria-hidden
                className="relative h-3 w-3 shrink-0 rounded-full border-2 transition-colors duration-500"
                style={{
                  borderColor: state === "next" ? "rgba(0,0,0,0.15)" : theme.accent,
                  background: state === "done" ? theme.accent : "#fff",
                }}
              />
              <span
                className={state === "current" ? "flex-1 font-semibold text-ink" : "flex-1 text-ink-secondary"}
              >
                {label}
              </span>
              {typeof grade === "number" && <GradeChip score={grade} />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
