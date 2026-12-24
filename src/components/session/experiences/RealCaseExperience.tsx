"use client";

import { useState } from "react";
import { HelpCircle, Megaphone, ShieldCheck, Sparkles, UserPlus, UserRound } from "lucide-react";

import { hexToRgba } from "@/lib/utils/color";

import { RichText } from "@/components/ui/rich-text";

import { ROLEPLAY_SCENARIOS } from "@/modules/spark/engines/scenarios";
import { getEngineTheme } from "@/modules/spark/engines/themes";
import { CASE_ACTS, readCase, type CaseAct } from "@/modules/spark/progress";
import type { SparkLearningSession, SparkSessionTurn, SparkTopic } from "@/modules/spark/types";

import { useSessionEngine } from "../useSessionEngine";
import { AnswerBox } from "./shared/AnswerBox";
import { ChallengeCard } from "./shared/ChallengeCard";
import { MethodStage } from "./shared/MethodStage";
import { MoveChooser, withMove, type Move } from "./shared/MoveChooser";
import { PastSteps } from "./shared/PastSteps";
import { PendingReply } from "./shared/PendingReply";

interface CaseMove extends Move {
  placeholder: string;
}

const MOVES: readonly [CaseMove, ...CaseMove[]] = [
  {
    tag: "Actúo",
    hint: "Propongo o decido",
    Icon: Megaphone,
    placeholder: "Escribe lo que dirías o harías, como si estuvieras ahí.",
  },
  {
    tag: "Pregunto",
    hint: "Me falta un dato",
    Icon: HelpCircle,
    placeholder: "¿Qué necesitas saber antes de decidir? Pregúntalo.",
  },
  {
    tag: "Sostengo",
    hint: "Mantengo mi plan",
    Icon: ShieldCheck,
    placeholder: "Explica por qué tu plan sigue siendo el correcto.",
  },
  {
    tag: "Pido ayuda",
    hint: "Sumo a alguien",
    Icon: UserPlus,
    placeholder: "¿A quién involucras y qué le dices?",
  },
];

const theme = getEngineTheme("roleplay");
const SPEECH = "text-[17px] font-medium text-ink md:text-[19px]";

/** Caso real: una escena en tres actos y un cierre fuera del personaje. */
export function RealCaseExperience({
  session,
  topics,
  initialTurns,
}: {
  session: SparkLearningSession;
  topics: SparkTopic[];
  initialTurns: SparkSessionTurn[];
}) {
  const engine = useSessionEngine({ session, initialTurns });
  const { acts, open, debrief } = readCase(engine.turns);
  const busy = engine.status === "streaming";

  return (
    <MethodStage
      session={session}
      topics={topics}
      engine={engine}
      finished={debrief !== null}
      phases={{
        labels: CASE_ACTS,
        current: debrief
          ? CASE_ACTS.length
          : Math.min((open?.act ?? acts.length + 1) - 1, CASE_ACTS.length - 1),
      }}
    >
      <PersonaBanner persona={session.persona} scenario={session.scenario} />
      <PastSteps
        engine="roleplay"
        steps={acts.map((act) => ({
          kicker: CASE_ACTS[act.act - 1] ?? `Acto ${act.act}`,
          title: act.scene?.decision_pressure || act.text,
          context: act.scene?.decision_pressure ? act.text : null,
          answer: act.move,
        }))}
      />
      <div data-active className="scroll-mt-32">
        {debrief ? (
          <Debrief act={debrief} />
        ) : open ? (
          <Scene
            key={open.act}
            act={open}
            draftKey={`${session.id}:acto-${open.act}`}
            busy={busy}
            onSubmit={engine.send}
          />
        ) : (
          busy && (
            <PendingReply
              engine="roleplay"
              answer={engine.pending}
              streamingText={engine.streamingText}
              textClassName={acts.length < CASE_ACTS.length - 1 ? SPEECH : undefined}
            />
          )
        )}
      </div>
    </MethodStage>
  );
}

/** Con quién hablas y por qué: siempre a la vista. */
function PersonaBanner({ persona, scenario }: { persona: string | null; scenario: string | null }) {
  if (!persona && !scenario) return null;
  // Los personajes de la lista se muestran con su nombre: su texto completo son
  // instrucciones para Nova.
  const listed = ROLEPLAY_SCENARIOS.find((item) => item.persona === persona);
  const name = listed?.label ?? persona;
  const detail = listed?.description ?? scenario;
  const Icon = listed?.Icon ?? UserRound;
  return (
    <section
      className="relative flex items-center gap-4 overflow-hidden rounded-3xl border p-4 md:gap-5 md:p-5"
      style={{ borderColor: hexToRgba(theme.accent, 0.2), background: theme.stageGradient }}
    >
      <span aria-hidden className="relative h-16 w-16 shrink-0 md:h-20 md:w-20">
        <span
          className="absolute inset-0 animate-[spin_24s_linear_infinite] rounded-full border-2 border-dashed"
          style={{ borderColor: hexToRgba(theme.accent, 0.45) }}
        />
        <span
          className="absolute inset-2 inline-flex items-center justify-center rounded-full text-white shadow-soft"
          style={{ background: theme.coachGradient }}
        >
          <Icon className="h-6 w-6 md:h-7 md:w-7" strokeWidth={1.5} />
        </span>
      </span>
      <div className="min-w-0">
        <p className="text-[12px] font-semibold" style={{ color: theme.ink }}>
          Estás hablando con
        </p>
        {name && (
          <p className="line-clamp-3 text-[16px] font-semibold leading-snug tracking-tight text-ink md:text-[18px]">
            {name}
          </p>
        )}
        {detail && (
          <p className="mt-0.5 line-clamp-3 text-[14px] leading-relaxed text-ink-secondary">
            {detail}
          </p>
        )}
      </div>
    </section>
  );
}

function Scene({
  act,
  draftKey,
  busy,
  onSubmit,
}: {
  act: CaseAct;
  draftKey: string;
  busy: boolean;
  onSubmit: (text: string) => Promise<boolean>;
}) {
  const [move, setMove] = useState<CaseMove>(MOVES[0]);
  const { scene } = act;
  const data = scene?.available_data ?? [];

  return (
    <ChallengeCard engine="roleplay" label={CASE_ACTS[act.act - 1] ?? "Escena"}>
      {scene?.prior_move_consequence && (
        <p className="mb-4 flex gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-[14px] leading-relaxed text-ink-secondary">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" strokeWidth={1.5} />
          {scene.prior_move_consequence}
        </p>
      )}
      <RichText text={act.text} className={SPEECH} />
      {data.length > 0 && (
        <div className="mt-5">
          <h3 className="mb-2 text-[13px] font-semibold text-ink-secondary">Lo que sabes</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {data.map((item) => (
              <li
                key={item}
                className="rounded-2xl border border-l-4 bg-white/80 p-3 text-[14px] leading-snug text-ink"
                style={{
                  borderColor: hexToRgba(theme.accent, 0.2),
                  borderLeftColor: theme.accent,
                }}
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}
      {scene?.decision_pressure && (
        <p
          className="mt-5 rounded-2xl p-4 text-[16px] font-semibold leading-snug"
          style={{ background: hexToRgba(theme.accent, 0.09), color: theme.ink }}
        >
          {scene.decision_pressure}
        </p>
      )}
      <AnswerBox
        engine="roleplay"
        draftKey={draftKey}
        label="Tu respuesta, en escena"
        placeholder={move.placeholder}
        cta="Responder"
        busy={busy}
        onSubmit={(text) => onSubmit(withMove(move, text))}
      >
        <MoveChooser
          engine="roleplay"
          legend="¿Qué haces?"
          moves={MOVES}
          value={move}
          disabled={busy}
          onChange={setMove}
        />
      </AnswerBox>
    </ChallengeCard>
  );
}

function Debrief({ act }: { act: CaseAct }) {
  const { scene, text } = act;
  const lessons = scene?.available_data ?? [];
  return (
    <ChallengeCard engine="roleplay" label="Fuera del personaje: cómo te fue">
      {scene?.prior_move_consequence && (
        <p className="mb-4 text-[18px] font-semibold leading-snug tracking-tight text-ink md:text-[20px]">
          {scene.prior_move_consequence}
        </p>
      )}
      <RichText text={text} className="text-[15px] text-ink-secondary" />
      {lessons.length > 0 && (
        <div className="mt-5">
          <h3 className="mb-2 text-[14px] font-semibold text-ink">Lo que te llevas</h3>
          <ul className="flex flex-col gap-2">
            {lessons.map((lesson) => (
              <li
                key={lesson}
                className="border-l-2 py-0.5 pl-3 text-[14px] leading-relaxed text-ink-secondary"
                style={{ borderColor: theme.accent }}
              >
                {lesson}
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChallengeCard>
  );
}
