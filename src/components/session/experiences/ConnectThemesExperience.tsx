"use client";

import { useState } from "react";
import {
  ArrowRight,
  FlaskConical,
  Network,
  SlidersHorizontal,
  ThumbsDown,
  ThumbsUp,
  Wand2,
} from "lucide-react";

import { hexToRgba } from "@/lib/utils/color";

import { Button } from "@/components/ui/button";
import { RichText } from "@/components/ui/rich-text";

import { getEngineTheme } from "@/modules/spark/engines/themes";
import {
  readBridges,
  withoutQuestions,
  type Bridge,
  type BridgeQuality,
} from "@/modules/spark/progress";
import type {
  GraphNodePayload,
  SparkLearningSession,
  SparkSessionTurn,
  SparkTopic,
} from "@/modules/spark/types";

import { useSessionEngine } from "../useSessionEngine";
import { AnswerBox } from "./shared/AnswerBox";
import { ChallengeCard } from "./shared/ChallengeCard";
import { MethodStage } from "./shared/MethodStage";
import { MoveChooser, withMove, type Move } from "./shared/MoveChooser";
import { PastSteps } from "./shared/PastSteps";
import { PendingReply } from "./shared/PendingReply";

const START_MESSAGE = "Empecemos con la primera conexión.";
const PHASES = ["Conexión 1", "Conexión 2", "Conexión 3"] as const;

interface Verdict extends Move {
  placeholder: string;
}

const VERDICTS: readonly Verdict[] = [
  {
    tag: "Validar",
    hint: "Se sostiene",
    Icon: ThumbsUp,
    placeholder: "¿Qué ejemplo o razón muestra que la conexión es real?",
  },
  {
    tag: "Matizar",
    hint: "Solo a veces",
    Icon: SlidersHorizontal,
    placeholder: "¿En qué casos se cumple y en cuáles no?",
  },
  {
    tag: "Refutar",
    hint: "No se sostiene",
    Icon: ThumbsDown,
    placeholder: "¿Dónde se rompe? Da un caso que la contradiga.",
  },
  {
    tag: "Extender",
    hint: "Va más lejos",
    Icon: Wand2,
    placeholder: "¿Qué más explica o predice esta conexión?",
  },
];

const QUALITY_LABELS: Record<BridgeQuality, string> = {
  superficial: "Superficial",
  sólida: "Sólida",
  profunda: "Profunda",
  forzada: "Bien refutada",
};

const theme = getEngineTheme("bridge_builder");

/** Conectar temas: tres puentes que el usuario valida o derriba. */
export function ConnectThemesExperience({
  session,
  topics,
  initialTurns,
}: {
  session: SparkLearningSession;
  topics: SparkTopic[];
  initialTurns: SparkSessionTurn[];
}) {
  const engine = useSessionEngine({ session, initialTurns });
  const { opening, bridges, open, closing } = readBridges(engine.turns);
  const busy = engine.status === "streaming";
  const good = bridges.filter((b) => b.quality && b.quality !== "superficial").length;

  return (
    <MethodStage
      session={session}
      topics={topics}
      engine={engine}
      finished={closing !== null}
      phases={{
        labels: PHASES,
        current: closing ? PHASES.length : Math.min(bridges.length, PHASES.length - 1),
        badge: good ? `${good} bien ${good === 1 ? "razonada" : "razonadas"}` : null,
      }}
    >
      <TopicConstellation topics={topics} />
      <PastSteps
        engine="bridge_builder"
        steps={bridges.map((bridge) => ({
          kicker: `Conexión ${bridge.index}`,
          title: bridgeTitle(bridge),
          answer: bridge.answer,
          tag: bridge.quality ? QUALITY_LABELS[bridge.quality] : null,
          note: bridge.proposal?.mechanism,
        }))}
      />
      <div data-active className="scroll-mt-32">
        {closing ? (
          <Closing text={closing.text} graph={closing.graph} />
        ) : open ? (
          <Proposal
            key={open.index}
            bridge={open}
            draftKey={`${session.id}:conexion-${open.index}`}
            busy={busy}
            onSubmit={engine.send}
          />
        ) : opening && !opening.answered ? (
          <ChallengeCard engine="bridge_builder" label="Nova presenta el mapa">
            <RichText text={opening.text} className="text-[16px] text-ink-secondary" />
            <Button
              className="mt-6 w-full text-white sm:w-auto"
              style={{ background: theme.coachGradient }}
              disabled={busy}
              onClick={() => void engine.send(START_MESSAGE)}
            >
              Empezar conexiones
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Button>
          </ChallengeCard>
        ) : (
          busy && (
            <PendingReply
              engine="bridge_builder"
              answer={bridges.length ? engine.pending : null}
              streamingText={engine.streamingText}
            />
          )
        )}
      </div>
    </MethodStage>
  );
}

function bridgeTitle({ proposal, text }: Bridge): string {
  return proposal?.concept_a && proposal.concept_b
    ? `${proposal.concept_a} → ${proposal.concept_b}`
    : text;
}

function Proposal({
  bridge,
  draftKey,
  busy,
  onSubmit,
}: {
  bridge: Bridge;
  draftKey: string;
  busy: boolean;
  onSubmit: (text: string) => Promise<boolean>;
}) {
  // Sin nada marcado: decidir si se sostiene es el ejercicio.
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const { proposal } = bridge;
  const structured = Boolean(proposal?.concept_a && proposal.concept_b);
  // La pregunta la hace la propia pantalla, junto a las opciones.
  const text = structured ? withoutQuestions(bridge.text) : bridge.text;

  return (
    <ChallengeCard engine="bridge_builder" label={`Nova propone · conexión ${bridge.index} de 3`}>
      {structured && <BridgeView a={proposal!.concept_a!} b={proposal!.concept_b!} />}
      {proposal?.mechanism && (
        <p className="mt-5 text-[18px] font-semibold leading-snug tracking-tight text-ink md:text-[20px]">
          {proposal.mechanism}
        </p>
      )}
      {text && text !== proposal?.mechanism && (
        <RichText text={text} className="mt-3 text-[15px] text-ink-secondary" />
      )}
      {proposal?.prediction && (
        <div className="mt-4 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" strokeWidth={1.5} />
          <p className="text-[14px] leading-relaxed text-ink-secondary">
            <span className="font-semibold text-amber-900">Si es cierta: </span>
            {proposal.prediction}
          </p>
        </div>
      )}
      <AnswerBox
        engine="bridge_builder"
        draftKey={draftKey}
        label="¿Por qué?"
        placeholder={verdict?.placeholder ?? "Primero elige una opción. Después, da tu razón."}
        cta="Responder"
        missing={verdict ? null : "Elige si se sostiene"}
        busy={busy}
        onSubmit={async (answer) => verdict !== null && (await onSubmit(withMove(verdict, answer)))}
      >
        <MoveChooser
          engine="bridge_builder"
          legend="¿Se sostiene esta conexión?"
          moves={VERDICTS}
          value={verdict}
          disabled={busy}
          onChange={setVerdict}
        />
      </AnswerBox>
    </ChallengeCard>
  );
}

/** Dos conceptos y el cable que los une. */
function BridgeView({ a, b }: { a: string; b: string }) {
  const { accent } = theme;
  return (
    <div
      className="relative flex items-center justify-between gap-3 overflow-hidden rounded-3xl border p-4 md:p-6"
      style={
        {
          borderColor: hexToRgba(accent, 0.2),
          background: hexToRgba(accent, 0.04),
          "--engine-accent-soft": hexToRgba(accent, 0.12),
        } as React.CSSProperties
      }
    >
      <span aria-hidden className="engine-grid-bg opacity-60" />
      <ConceptNode label={a} />
      <span aria-hidden className="relative flex min-w-[56px] flex-1 items-center justify-center">
        <svg viewBox="0 0 200 60" preserveAspectRatio="none" className="absolute h-14 w-full" fill="none">
          <path d="M0 30 Q100 -14 200 30" stroke={hexToRgba(accent, 0.22)} strokeWidth="5" />
          <path
            className="spark-cable"
            d="M0 30 Q100 -14 200 30"
            stroke={accent}
            strokeWidth="2.5"
            strokeDasharray="7 9"
          />
        </svg>
        <span
          className="relative inline-flex h-11 w-11 items-center justify-center rounded-full text-white"
          style={{ background: theme.coachGradient, boxShadow: `0 0 22px ${hexToRgba(accent, 0.45)}` }}
        >
          <Network className="h-5 w-5" strokeWidth={1.5} />
        </span>
      </span>
      <ConceptNode label={b} />
    </div>
  );
}

function ConceptNode({ label }: { label: string }) {
  return (
    <span
      className="relative w-[38%] max-w-[200px] break-words rounded-2xl border bg-white p-3 text-center text-[14px] font-semibold leading-tight text-ink shadow-soft md:p-4 md:text-[15px]"
      style={{ borderColor: hexToRgba(theme.accent, 0.35) }}
    >
      {label}
    </span>
  );
}

function TopicConstellation({ topics }: { topics: SparkTopic[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label="Temas que vas a conectar">
      {topics.map((topic) => (
        <li
          key={topic.id}
          className="inline-flex items-center gap-2 rounded-full border bg-white/85 px-3.5 py-1.5 text-[13px] font-medium text-ink"
          style={{ borderColor: hexToRgba(theme.accent, 0.28) }}
        >
          <span
            aria-hidden
            className="h-2 w-2 rounded-full"
            style={{ background: theme.accent, boxShadow: `0 0 8px ${theme.accent}` }}
          />
          {topic.title}
        </li>
      ))}
    </ul>
  );
}

/** El mapa que queda: solo las conexiones que resistieron. */
function Closing({ text, graph }: { text: string; graph: GraphNodePayload }) {
  return (
    <ChallengeCard engine="bridge_builder" label="Tu mapa final">
      {graph.edges.length > 0 && (
        <ul className="mb-5 flex flex-col gap-3">
          {graph.edges.map((edge, i) => (
            <li
              key={i}
              className="flex flex-col items-stretch gap-2 rounded-2xl border bg-white/80 p-3.5 text-center sm:flex-row sm:items-center sm:gap-3"
              style={{ borderColor: hexToRgba(theme.accent, 0.2) }}
            >
              <span className="flex-1 text-[14px] font-semibold text-ink">{edge.source}</span>
              <span
                className="rounded-full px-3 py-1 text-[13px]"
                style={{ background: hexToRgba(theme.accent, 0.1), color: theme.ink }}
              >
                {edge.relationship}
              </span>
              <span className="flex-1 text-[14px] font-semibold text-ink">{edge.target}</span>
            </li>
          ))}
        </ul>
      )}
      <RichText text={text} className="text-[15px] text-ink-secondary" />
    </ChallengeCard>
  );
}
