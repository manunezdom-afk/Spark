"use client";

import { useState } from "react";
import { Handshake, ShieldHalf, SlidersHorizontal, Sword } from "lucide-react";

import { hexToRgba } from "@/lib/utils/color";

import { GradeChip } from "@/components/ui/grade-chip";
import { RichText } from "@/components/ui/rich-text";

import { getEngineTheme } from "@/modules/spark/engines/themes";
import {
  averageGrade,
  DUEL_ROUNDS,
  readDuel,
  type DuelRound,
} from "@/modules/spark/progress";
import type { SparkLearningSession, SparkSessionTurn, SparkTopic } from "@/modules/spark/types";

import { useSessionEngine, type SessionEngine } from "../useSessionEngine";
import { AnswerBox } from "./shared/AnswerBox";
import { ChallengeCard } from "./shared/ChallengeCard";
import { MethodStage } from "./shared/MethodStage";
import { MoveChooser, withMove, type Move } from "./shared/MoveChooser";
import { PastSteps } from "./shared/PastSteps";
import { PendingReply } from "./shared/PendingReply";

interface Tactic extends Move {
  placeholder: string;
}

const TACTICS: readonly [Tactic, ...Tactic[]] = [
  {
    tag: "Defender",
    hint: "Sostengo mi idea",
    Icon: ShieldHalf,
    placeholder: "Da la evidencia o el ejemplo que sostiene tu postura.",
  },
  {
    tag: "Matizar",
    hint: "Es cierto en parte",
    Icon: SlidersHorizontal,
    placeholder: "Qué aceptas, qué no, y por qué importa la diferencia.",
  },
  {
    tag: "Conceder",
    hint: "Tienes razón en eso",
    Icon: Handshake,
    placeholder: "Reconoce el punto y di cómo queda ahora tu postura.",
  },
  {
    tag: "Contraatacar",
    hint: "Tu objeción falla",
    Icon: Sword,
    placeholder: "Muestra con un caso concreto dónde se cae la objeción.",
  },
];

const theme = getEngineTheme("devils_advocate");
const OBJECTION = "text-[18px] font-medium text-ink md:text-[19px]";
const LAST_OBJECTION = 2;

/** Defender postura: una idea, dos objeciones y un veredicto. */
export function DefendPostureExperience({
  session,
  topics,
  initialTurns,
}: {
  session: SparkLearningSession;
  topics: SparkTopic[];
  initialTurns: SparkSessionTurn[];
}) {
  const engine = useSessionEngine({ session, initialTurns });
  const { rounds, open, verdict } = readDuel(engine.turns);
  const solidity = averageGrade(rounds.map((r) => r.score));
  const stance = rounds[0]?.answer;

  return (
    <MethodStage
      session={session}
      topics={topics}
      engine={engine}
      finished={verdict !== null}
      phases={{
        labels: DUEL_ROUNDS,
        current: verdict ? DUEL_ROUNDS.length : (open?.round ?? Math.min(rounds.length, 3)),
        badge: solidity !== null ? `Solidez ${solidity}` : null,
      }}
    >
      {stance && <Stance text={stance} solidity={solidity} />}
      <PastSteps
        engine="devils_advocate"
        steps={rounds.slice(1).map((round) => ({
          kicker: DUEL_ROUNDS[round.round] ?? `Ronda ${round.round}`,
          title: round.attack?.closing_question || round.text,
          context: round.attack?.closing_question ? round.text : null,
          answer: round.answer,
          grade: round.score,
          note: round.note,
        }))}
      />
      <div data-active className="scroll-mt-32">
        {verdict ? (
          <Verdict verdict={verdict} last={rounds.at(-1)} />
        ) : open ? (
          open.round === 0 ? (
            <Opening session={session} round={open} engine={engine} />
          ) : (
            <Duel
              key={open.round}
              session={session}
              round={open}
              last={rounds.at(-1)}
              engine={engine}
            />
          )
        ) : (
          engine.status === "streaming" && (
            <PendingReply
              engine="devils_advocate"
              answer={engine.pending}
              streamingText={engine.streamingText}
              textClassName={rounds.length > 0 && rounds.length <= LAST_OBJECTION ? OBJECTION : undefined}
            />
          )
        )}
      </div>
    </MethodStage>
  );
}

/** La postura queda siempre a la vista, con el pulso real del debate. */
function Stance({ text, solidity }: { text: string; solidity: number | null }) {
  return (
    <section
      className="flex flex-col gap-4 rounded-3xl border bg-white/80 p-4 md:flex-row md:items-center md:gap-8 md:p-5"
      style={{ borderColor: hexToRgba(theme.accent, 0.16) }}
    >
      <div className="flex min-w-0 flex-1 gap-3">
        <span
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
          style={{ background: theme.coachGradient }}
        >
          <ShieldHalf className="h-5 w-5" strokeWidth={1.5} />
        </span>
        <div className="min-w-0">
          <p className="text-[12px] font-semibold" style={{ color: theme.ink }}>
            Tu postura
          </p>
          <p className="line-clamp-3 text-[15px] font-medium leading-snug text-ink">
            {/* Las sesiones anteriores la guardaban con un encabezado. */}
            {text.replace(/^Mi postura:\s*/i, "").replace(/\n\nEstoy listo[\s\S]*$/i, "")}
          </p>
        </div>
      </div>
      {solidity !== null && (
        <div className="w-full md:w-64">
          <div className="mb-1.5 flex justify-between text-[12px] font-semibold">
            <span className="text-amber-800">Tú {solidity}</span>
            <span className="text-rose-800">Nova {100 - solidity}</span>
          </div>
          <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
            <span
              className="rounded-l-full bg-gradient-to-r from-amber-400 to-amber-500 transition-[width] duration-700"
              style={{ width: `${solidity}%` }}
            />
            <span className="flex-1 rounded-r-full bg-gradient-to-r from-rose-500 to-rose-700" />
          </div>
        </div>
      )}
    </section>
  );
}

interface RoundProps {
  session: SparkLearningSession;
  round: DuelRound;
  engine: SessionEngine;
}

function Opening({ session, round, engine }: RoundProps) {
  const question = round.attack?.closing_question;
  return (
    <ChallengeCard engine="devils_advocate" label="Declara tu postura">
      <RichText text={round.text} className="text-[15px] text-ink-secondary md:text-[16px]" />
      {question && (
        <h2 className="mt-4 text-[20px] font-semibold leading-snug tracking-tight text-ink md:text-[22px]">
          {question}
        </h2>
      )}
      <AnswerBox
        engine="devils_advocate"
        draftKey={`${session.id}:postura`}
        label="Tu postura, en una frase"
        placeholder="Una idea discutible que puedas sostener."
        cta="Sostener esta postura"
        busy={engine.status === "streaming"}
        onSubmit={engine.send}
      />
    </ChallengeCard>
  );
}

/** El duelo: a la izquierda ataca Nova, a la derecha respondes tú. */
function Duel({ session, round, last, engine }: RoundProps & { last: DuelRound | undefined }) {
  const [tactic, setTactic] = useState<Tactic>(TACTICS[0]);
  const busy = engine.status === "streaming";
  const attack = round.attack;

  return (
    <div className="grid items-stretch gap-4 lg:grid-cols-2">
      <ChallengeCard
        engine="devils_advocate"
        label={attack ? `Nova objeta · ${attack.attack_label}` : "Nova objeta"}
        aside={last?.score != null && <GradeChip score={last.score} label="Tu respuesta anterior" />}
      >
        {last?.note && (
          <p className="mb-4 border-l-2 border-amber-300 pl-3 text-[14px] leading-relaxed text-ink-secondary">
            {last.note}
          </p>
        )}
        <RichText text={round.text} className={OBJECTION} />
        {attack?.closing_question && (
          <p
            className="mt-5 rounded-2xl p-4 text-[16px] font-semibold leading-snug"
            style={{ background: hexToRgba(theme.accent, 0.07), color: theme.ink }}
          >
            {attack.closing_question}
          </p>
        )}
      </ChallengeCard>

      <article className="engine-card-rise rounded-3xl border border-amber-200 bg-white/90 p-5 shadow-soft md:p-7">
        <span className="inline-flex h-7 items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 text-[12px] font-semibold text-amber-800">
          <ShieldHalf className="h-3.5 w-3.5" strokeWidth={1.5} />
          Tu respuesta
        </span>
        <AnswerBox
          engine="devils_advocate"
          draftKey={`${session.id}:ronda-${round.round}`}
          label="Tu argumento"
          placeholder={tactic.placeholder}
          cta="Responder"
          busy={busy}
          onSubmit={(text) => engine.send(withMove(tactic, text))}
        >
          <MoveChooser
            engine="devils_advocate"
            legend="¿Cómo vas a responder?"
            moves={TACTICS}
            narrow
            value={tactic}
            disabled={busy}
            onChange={setTactic}
          />
        </AnswerBox>
      </article>
    </div>
  );
}

function Verdict({ verdict, last }: { verdict: DuelRound; last: DuelRound | undefined }) {
  // Las sesiones anteriores guardaban el balance en `objection`.
  const balance = verdict.attack?.verdict ?? verdict.attack?.objection;
  return (
    <ChallengeCard
      engine="devils_advocate"
      label="Veredicto"
      aside={last?.score != null && <GradeChip score={last.score} label="Tu respuesta anterior" />}
    >
      {balance && (
        <p className="mb-4 text-[18px] font-semibold leading-snug tracking-tight text-ink md:text-[20px]">
          {balance}
        </p>
      )}
      {verdict.text !== balance && (
        <RichText text={verdict.text} className="text-[15px] text-ink-secondary" />
      )}
    </ChallengeCard>
  );
}
