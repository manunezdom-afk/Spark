"use client";

import { Mic, Square, Volume2 } from "lucide-react";

import { useSpeech } from "@/lib/utils/use-speech";

import { RichText } from "@/components/ui/rich-text";

import { getEngineTheme } from "@/modules/spark/engines/themes";
import { ORAL_QUESTIONS, readOral, type Round } from "@/modules/spark/progress";
import type {
  OralPayload,
  SparkLearningSession,
  SparkSessionTurn,
  TopicInfo,
} from "@/modules/spark/types";

import { useSessionEngine, type SessionEngine } from "../useSessionEngine";
import { AnswerBox } from "./shared/AnswerBox";
import { ChallengeCard } from "./shared/ChallengeCard";
import { RoundsPanel, RoundsStage } from "./shared/RoundsStage";

const theme = getEngineTheme("oral");

/** Examen oral: cuatro preguntas que se responden hablando, corregidas como en el examen. */
export function OralExperience({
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
      rounds={readOral(engine.turns)}
      labels={ORAL_QUESTIONS}
      asked={(payload) => payload.question}
      solution={(payload) => payload.prior_expected ?? []}
      solutionTitle="Una respuesta completa decía"
      aside={(grades, current) => (
        <RoundsPanel
          engine="oral"
          title="Tu examen"
          labels={ORAL_QUESTIONS}
          grades={grades}
          current={current}
        />
      )}
    >
      {(open) => <Question session={session} engine={engine} open={open} />}
    </RoundsStage>
  );
}

function Question({
  session,
  engine,
  open,
}: {
  session: SparkLearningSession;
  engine: SessionEngine;
  open: Round<OralPayload>;
}) {
  const speech = useSpeech();
  const { asked, number, text } = open;
  const question = asked?.question ?? text;

  return (
    <ChallengeCard
      engine="oral"
      label={`Pregunta ${number} de ${ORAL_QUESTIONS.length}`}
      aside={
        speech.available && (
          <button
            type="button"
            onClick={() => (speech.speaking ? speech.stop() : speech.speak(question))}
            className="hit-area inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-[13px] font-semibold transition-colors hover:bg-black/[0.04]"
            style={{ color: theme.ink }}
          >
            {speech.speaking ? (
              <Square className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            ) : (
              <Volume2 className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            )}
            {speech.speaking ? "Detener" : "Escuchar"}
          </button>
        )
      }
    >
      {number === 1 && asked && text && (
        <RichText text={text} className="mb-3 text-[15px] text-ink-secondary" />
      )}
      <h2 className="text-[20px] font-semibold leading-snug tracking-tight text-ink md:text-[23px]">
        {question}
      </h2>
      <AnswerBox
        engine="oral"
        draftKey={`${session.id}:${number}`}
        label="Tu respuesta"
        placeholder="Respóndela primero en voz alta, como en el examen. Después escribe lo que dijiste."
        cta="Responder"
        busy={engine.status === "streaming"}
        onSubmit={(answer) => {
          speech.stop();
          return engine.send(answer);
        }}
      >
        {number === 1 && (
          <p className="flex items-start gap-2 text-[13px] leading-relaxed text-ink-secondary">
            <Mic className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} style={{ color: theme.accent }} aria-hidden />
            También puedes dictarla con el micrófono de tu teclado. No importa cómo quede escrita: cuenta lo que dices.
          </p>
        )}
      </AnswerBox>
    </ChallengeCard>
  );
}
