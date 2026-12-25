"use client";

import { useState } from "react";
import { Check, Lightbulb } from "lucide-react";

import { hexToRgba } from "@/lib/utils/color";

import { Button } from "@/components/ui/button";
import { RichText } from "@/components/ui/rich-text";

import { getEngineTheme } from "@/modules/spark/engines/themes";
import { PRACTICE_ROUNDS, readPractice, type Round } from "@/modules/spark/progress";
import type {
  PracticePayload,
  SparkLearningSession,
  SparkSessionTurn,
  TopicInfo,
} from "@/modules/spark/types";

import { useSessionEngine, type SessionEngine } from "../useSessionEngine";
import { AnswerBox } from "./shared/AnswerBox";
import { ChallengeCard } from "./shared/ChallengeCard";
import { RoundsPanel, RoundsStage, StepList } from "./shared/RoundsStage";

const theme = getEngineTheme("practice");

/** Resolver ejercicios: uno con ejemplo, otro con menos ayuda y el último por su cuenta. */
export function PracticeExperience({
  session,
  topics,
  initialTurns,
}: {
  session: SparkLearningSession;
  topics: TopicInfo[];
  initialTurns: SparkSessionTurn[];
}) {
  const engine = useSessionEngine({ session, initialTurns });
  return (
    <RoundsStage
      session={session}
      topics={topics}
      engine={engine}
      rounds={readPractice(engine.turns)}
      labels={PRACTICE_ROUNDS}
      asked={(payload) => payload.exercise}
      solution={(payload) => payload.prior_solution ?? []}
      solutionTitle="Así se resolvía"
      aside={(grades, current) => (
        <RoundsPanel
          engine="practice"
          title="Cada vez con menos ayuda"
          labels={PRACTICE_ROUNDS}
          grades={grades}
          current={current}
        />
      )}
    >
      {(open) => <Exercise session={session} engine={engine} open={open} />}
    </RoundsStage>
  );
}

function Exercise({
  session,
  engine,
  open,
}: {
  session: SparkLearningSession;
  engine: SessionEngine;
  open: Round<PracticePayload>;
}) {
  const [hinted, setHinted] = useState(false);
  const { asked, number } = open;
  const example = asked?.example;
  const given = asked?.given_steps ?? [];

  return (
    <>
      {example && <Example example={example} intro={open.text} />}
      <ChallengeCard
        engine="practice"
        label={example ? "Ahora tú, con uno parecido" : `Ejercicio ${number} · ${PRACTICE_ROUNDS[number - 1]}`}
      >
        {/* En los demás turnos, el texto es la corrección y va arriba. */}
        {number === 1 && !example && asked && open.text && (
          <RichText text={open.text} className="mb-3 text-[15px] text-ink-secondary" />
        )}
        <RichText
          text={asked?.exercise ?? open.text}
          className="text-[18px] font-semibold leading-snug tracking-tight text-ink md:text-[20px]"
        />
        {given.length > 0 && (
          <div
            className="mt-5 rounded-2xl border p-4"
            style={{
              borderColor: hexToRgba(theme.accent, 0.22),
              background: hexToRgba(theme.accent, 0.05),
            }}
          >
            <p className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold" style={{ color: theme.ink }}>
              <Check className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              {given.length === 1 ? "El primer paso ya está" : "Estos pasos ya están"}
            </p>
            <StepList items={given} />
          </div>
        )}
        {hinted && asked?.hint && (
          <div
            role="status"
            className="engine-card-rise mt-4 flex gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-[14px] text-amber-900"
          >
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
            <RichText text={asked.hint} />
          </div>
        )}
        <AnswerBox
          engine="practice"
          draftKey={`${session.id}:${number}`}
          label={given.length ? "Sigue desde ahí" : "Tu desarrollo"}
          placeholder="Escribe los pasos, no solo el resultado: así Nova ve dónde te trabas."
          cta="Corregir"
          busy={engine.status === "streaming"}
          onSubmit={engine.send}
          secondary={
            asked?.hint && !hinted ? (
              <Button type="button" variant="ghost" onClick={() => setHinted(true)}>
                <Lightbulb className="h-4 w-4" strokeWidth={1.5} />
                Dame una pista
              </Button>
            ) : null
          }
        />
      </ChallengeCard>
    </>
  );
}

/** Uno ya resuelto, con el porqué de cada paso: el camino antes de andarlo. */
function Example({
  example,
  intro,
}: {
  example: NonNullable<PracticePayload["example"]>;
  intro: string;
}) {
  return (
    <ChallengeCard engine="practice" label="Mira cómo se resuelve">
      {intro && <RichText text={intro} className="mb-4 text-[15px] text-ink-secondary" />}
      <RichText text={example.problem} className="text-[16px] font-semibold leading-snug text-ink" />
      <ol className="mt-4 flex flex-col">
        {example.steps.map(({ step, why }, i) => (
          <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
            {i < example.steps.length - 1 && (
              <span
                aria-hidden
                className="absolute left-[13px] top-7 h-[calc(100%-1.75rem)] w-0.5"
                style={{ background: hexToRgba(theme.accent, 0.25) }}
              />
            )}
            <span
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold"
              style={{ background: hexToRgba(theme.accent, 0.14), color: theme.ink }}
            >
              {i + 1}
            </span>
            <div className="min-w-0 pt-0.5 text-[15px] leading-relaxed">
              <p className="whitespace-pre-wrap break-words text-ink">{step}</p>
              {why && <p className="text-[14px] text-ink-secondary">{why}</p>}
            </div>
          </li>
        ))}
      </ol>
      {example.answer && (
        <p className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-[15px] font-semibold text-emerald-900">
          {example.answer}
        </p>
      )}
    </ChallengeCard>
  );
}
