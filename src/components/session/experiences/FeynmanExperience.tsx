"use client";

import { Baby, Smile } from "lucide-react";

import { hexToRgba } from "@/lib/utils/color";

import { GradeChip } from "@/components/ui/grade-chip";
import { RichText } from "@/components/ui/rich-text";

import { getEngineTheme } from "@/modules/spark/engines/themes";
import {
  averageGrade,
  FEYNMAN_ROUNDS,
  readFeynman,
  type FeynmanRound,
} from "@/modules/spark/progress";
import type { SparkLearningSession, SparkSessionTurn, SparkTopic } from "@/modules/spark/types";

import { useSessionEngine } from "../useSessionEngine";
import { AnswerBox } from "./shared/AnswerBox";
import { ChallengeCard } from "./shared/ChallengeCard";
import { MethodStage } from "./shared/MethodStage";
import { PastSteps } from "./shared/PastSteps";
import { PendingReply } from "./shared/PendingReply";

const theme = getEngineTheme("feynman");

/** Método Feynman: si un niño lo entiende, tú también lo entendiste. */
export function FeynmanExperience({
  session,
  topics,
  initialTurns,
}: {
  session: SparkLearningSession;
  topics: SparkTopic[];
  initialTurns: SparkSessionTurn[];
}) {
  const engine = useSessionEngine({ session, initialTurns });
  const { rounds, open, closing } = readFeynman(engine.turns);
  const simplicity = averageGrade(rounds.map((r) => r.simplicity));
  const busy = engine.status === "streaming";
  const last = rounds.at(-1);

  return (
    <MethodStage
      session={session}
      topics={topics}
      engine={engine}
      finished={closing !== null}
      phases={{
        labels: FEYNMAN_ROUNDS,
        current: closing
          ? FEYNMAN_ROUNDS.length
          : Math.min((open?.round ?? rounds.length + 1) - 1, FEYNMAN_ROUNDS.length - 1),
        badge: simplicity !== null ? `Claridad ${simplicity}` : null,
      }}
    >
      <PastSteps
        engine="feynman"
        steps={rounds.map((round) => ({
          kicker: `Explicación ${round.round}`,
          title: round.payload?.child_question ?? round.text,
          answer: round.explanation,
          grade: round.simplicity,
          note: round.jargon.length > 0 && <Jargon words={round.jargon} />,
        }))}
      />
      <div data-active className="scroll-mt-32">
        {closing ? (
          <Closing round={closing} last={last} />
        ) : open ? (
          <ChallengeCard
            engine="feynman"
            label="Un niño de 10 años te pregunta"
            aside={last?.simplicity != null && <GradeChip score={last.simplicity} label="Claridad" />}
          >
            <div className="flex flex-col gap-5 md:flex-row md:items-start md:gap-7">
              <Child happy={(last?.simplicity ?? 100) >= 70} />
              <div className="min-w-0 flex-1">
                <Speech round={open} />
                {last && last.jargon.length > 0 && (
                  <div className="mt-4">
                    <Jargon words={last.jargon} />
                  </div>
                )}
              </div>
            </div>
            <AnswerBox
              engine="feynman"
              draftKey={`${session.id}:ronda-${open.round}`}
              label="Tu explicación"
              placeholder="Usa ejemplos de todos los días. Si aparece una palabra difícil, explícala."
              cta="Explicar"
              busy={busy}
              onSubmit={engine.send}
            />
          </ChallengeCard>
        ) : (
          busy && (
            <PendingReply
              engine="feynman"
              answer={engine.pending}
              streamingText={engine.streamingText}
            />
          )
        )}
      </div>
    </MethodStage>
  );
}

function Child({ happy }: { happy: boolean }) {
  const Icon = happy ? Smile : Baby;
  return (
    <div aria-hidden className="relative mx-auto h-28 w-28 shrink-0 md:mx-0 md:h-36 md:w-36">
      <span className="absolute -inset-3 opacity-60 blur-xl" style={{ background: theme.stageGlow }} />
      <span
        className="absolute inset-0 animate-[spin_20s_linear_infinite] rounded-full border-2 border-dashed"
        style={{ borderColor: hexToRgba(theme.accent, 0.5) }}
      />
      <span
        className="absolute inset-3 animate-[spin_14s_linear_infinite_reverse] rounded-full border border-dashed"
        style={{ borderColor: hexToRgba(theme.accent, 0.4) }}
      />
      <span className="animate-float absolute inset-6 inline-flex items-center justify-center rounded-full border border-emerald-100 bg-white shadow-soft">
        <Icon className="h-9 w-9 md:h-11 md:w-11" strokeWidth={1.5} style={{ color: theme.accent }} />
      </span>
    </div>
  );
}

function Speech({ round }: { round: FeynmanRound }) {
  const { payload, text } = round;
  const question = payload?.child_question;
  return (
    <div
      className="relative rounded-3xl rounded-tl-md border p-4 md:p-5"
      style={{
        borderColor: hexToRgba(theme.accent, 0.25),
        background: hexToRgba(theme.accent, 0.06),
      }}
    >
      {payload?.child_reaction && (
        <p className="mb-2 text-[14px] leading-relaxed text-ink-secondary">
          {payload.child_reaction}
        </p>
      )}
      {question ? (
        <h2 className="text-[19px] font-semibold leading-snug tracking-tight text-ink md:text-[22px]">
          {question}
        </h2>
      ) : (
        <RichText text={text} className="text-[17px] font-medium text-ink" />
      )}
    </div>
  );
}

/** Palabras que Nova marcó en la explicación anterior. */
function Jargon({ words }: { words: string[] }) {
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-secondary">
      Palabras que no entendió:
      {words.map((word) => (
        <span
          key={word}
          className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-medium text-rose-800"
        >
          {word}
        </span>
      ))}
    </p>
  );
}

function Closing({ round, last }: { round: FeynmanRound; last: FeynmanRound | undefined }) {
  const summary = round.payload?.child_summary;
  return (
    <ChallengeCard
      engine="feynman"
      label="Esto fue lo que entendió"
      aside={last?.simplicity != null && <GradeChip score={last.simplicity} label="Claridad" />}
    >
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:gap-7">
        <Child happy={(last?.simplicity ?? 100) >= 45} />
        <div className="min-w-0 flex-1">
          {summary && (
            <p className="text-[19px] font-semibold leading-snug tracking-tight text-ink md:text-[22px]">
              «{summary}»
            </p>
          )}
          {round.text && round.text !== summary && (
            <RichText text={round.text} className="mt-3 text-[15px] text-ink-secondary" />
          )}
          <p className="mt-4 text-[14px] leading-relaxed text-ink-secondary">
            Compara su versión con la tuya: lo que falte ahí es lo que todavía te cuesta explicar.
          </p>
        </div>
      </div>
    </ChallengeCard>
  );
}
