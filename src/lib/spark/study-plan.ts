// Decide qué conviene entrenar ahora y con qué método. Lógica pura: la usan
// Hoy, la pantalla de resultado y la ficha de cada tema.

import { deckHref } from "@/lib/spark/cards";
import { examTopics } from "@/lib/spark/exams";
import type { Deadline } from "@/lib/spark/user-context";
import { dayEnd } from "@/lib/time/days";
import { formatDaysAhead } from "@/lib/time/relative";

import {
  ENGINE_LABELS,
  ENGINE_TOPIC_LIMITS,
  METHOD_MINUTES,
  usesNova,
  type MethodEngine,
} from "@/modules/spark/engines/catalog";
import type {
  LearningEngine,
  SparkErrorPattern,
  SparkLearningSession,
  SparkMasteryState,
  SparkTopic,
} from "@/modules/spark/types";

// ── Qué método le sirve a un tema ────────────────────────────

export interface TopicLevel {
  /** Dominio, 0–100. */
  score: number;
  /** Sesiones terminadas. */
  sessions: number;
  openErrors: number;
  lastEngine?: LearningEngine | null;
}

export interface MethodChoice {
  engine: MethodEngine;
  reason: string;
}

/**
 * Los dos métodos que más le sirven a un tema según su nivel: primero
 * entender, luego explicarlo con palabras propias, después defenderlo y
 * aplicarlo. No repite el último usado si hay otra opción igual de buena.
 */
export function chooseMethods(level: TopicLevel): [MethodChoice, MethodChoice] {
  const { score, sessions, openErrors, lastEngine } = level;
  if (sessions === 0) {
    return [
      { engine: "socratic", reason: "Es tu primera vez con este tema: empieza por el porqué." },
      { engine: "feynman", reason: "Explícalo simple y verás al instante qué te falta." },
    ];
  }

  const byLevel = choicesByLevel(score);
  if (openErrors > 0 && lastEngine !== "debugger") {
    const count = openErrors === 1 ? "un error" : `${openErrors} errores`;
    return [
      { engine: "debugger", reason: `Tienes ${count} por corregir en este tema.` },
      byLevel[0].engine === "debugger" ? byLevel[1] : byLevel[0],
    ];
  }
  return byLevel[0].engine === lastEngine ? [byLevel[1], byLevel[0]] : byLevel;
}

function choicesByLevel(score: number): [MethodChoice, MethodChoice] {
  if (score < 45) {
    return [
      { engine: "socratic", reason: "Todavía no está firme: vuelve a la base, pregunta a pregunta." },
      { engine: "feynman", reason: "Explícalo simple para encontrar la pieza que falta." },
    ];
  }
  if (score < 70) {
    return [
      { engine: "feynman", reason: "Ya tienes la base: comprueba si puedes explicarla simple." },
      { engine: "debugger", reason: "Afina el ojo: encuentra lo que está mal en un texto creíble." },
    ];
  }
  if (score < 85) {
    return [
      { engine: "devils_advocate", reason: "Vas bien: defiéndelo cuando te lo cuestionan." },
      { engine: "roleplay", reason: "Vas bien: úsalo en una situación real." },
    ];
  }
  return [
    { engine: "roleplay", reason: "Lo dominas: úsalo en una situación real." },
    { engine: "devils_advocate", reason: "Lo dominas: ponlo a prueba con objeciones difíciles." },
  ];
}

/**
 * Lo que más le conviene a un tema ahora, lo mejor primero. Cuando le toca
 * repaso y hay apuntes con qué comparar, nada fija tanto como recordarlo sin
 * mirar. Sin Nova, es lo que queda.
 */
export function methodsFor(
  { topic, level, due }: Pick<TopicOption, "topic" | "level" | "due">,
  withoutNova = false,
): MethodChoice[] {
  if (withoutNova) {
    return [{ engine: "recall", reason: due ? RECALL_DUE : RECALL_REASON }];
  }
  const methods: MethodChoice[] = chooseMethods(level);
  const recall = due && !level.openErrors && level.lastEngine !== "recall" && hasNotes(topic);
  return recall ? [{ engine: "recall", reason: RECALL_DUE }, ...methods] : methods;
}

const RECALL_REASON = "Escribe lo que recuerdas sin mirar y compáralo con tus apuntes.";
const RECALL_DUE = "Le toca repaso: escribe lo que recuerdas sin mirar tus apuntes.";

/** Pegados en Spark o traídos de Kairos. */
export const hasNotes = (topic: SparkTopic): boolean =>
  Boolean(topic.summary?.trim()) || (topic.source_note_ids ?? []).length > 0;

// ── Qué hacer hoy ────────────────────────────────────────────

export interface StudySnapshot {
  topics: SparkTopic[];
  mastery: SparkMasteryState[];
  /** Errores sin corregir. */
  errors: SparkErrorPattern[];
  /** Sesiones terminadas, la más nueva primero. */
  completed: SparkLearningSession[];
  activeSessions: SparkLearningSession[];
  cardsDue: number;
  /** La próxima prueba o entrega. */
  deadline: Deadline | null;
  /** Nova no puede contestar: solo se propone lo que no la necesita. */
  withoutNova?: boolean;
}

interface StepBase {
  title: string;
  /** Por qué ahora. */
  reason: string;
  cta: string;
  minutes: number | null;
  /** Da el color y el ícono; null es el repaso de tarjetas. */
  engine: LearningEngine | null;
}

/** `link` lleva a una pantalla; `train` empieza la sesión con un toque. */
export type StudyStep =
  | (StepBase & { kind: "link"; href: string; /** Sesión que se retoma. */ sessionId?: string })
  | (StepBase & { kind: "train"; engine: MethodEngine; topicIds: string[] });

/** Para listas: dos temas pueden llamarse igual, su destino no. */
export const stepKey = (step: StudyStep): string =>
  step.kind === "link" ? step.href : `${step.engine}-${step.topicIds.join("-")}`;

const MAX_STEPS = 3;
const HOUR = 3_600_000;
/** Pasado este tiempo, una sesión a medias ya no es «lo que estabas haciendo». */
const RESUME_WINDOW = 72 * HOUR;
/** Después de una prueba, el simulacro deja de ser lo urgente por un rato. */
const TEST_REST = 20 * HOUR;

/** Los próximos pasos, el más importante primero. Sin temas, queda vacío. */
export function buildStudyPlan(
  snapshot: StudySnapshot,
  now: Date = new Date(),
  timeZone?: string,
): StudyStep[] {
  const { activeSessions, cardsDue, completed, deadline, withoutNova = false } = snapshot;
  const topics = snapshot.topics.filter((t) => !t.is_archived);
  if (!topics.length) return [];

  const steps: StudyStep[] = [];
  const age = (iso: string | null) => (iso ? now.getTime() - Date.parse(iso) : Infinity);
  const justTested = completed.some((s) => isTest(s.engine) && age(s.ended_at) < TEST_REST);
  if (deadline && deadline.days <= 7 && !justTested && !withoutNova) {
    steps.push(examStep(deadline, topics));
  }

  const open = activeSessions.find(
    (s) => age(s.started_at) < RESUME_WINDOW && (!withoutNova || endsWithoutNova(s.engine)),
  );
  if (open) steps.push(resumeStep(open, topics));
  if (cardsDue > 0) steps.push(cardsStep(cardsDue));

  // Un tema con sesión abierta ya está en el plan.
  const busy = new Set(open?.topic_ids ?? []);
  const ranked = rankTopics({ ...snapshot, topics }, now, timeZone);
  const comparable = withoutNova ? ranked.filter((o) => hasNotes(o.topic)) : ranked;
  for (const option of comparable.length ? comparable : ranked) {
    if (!busy.has(option.topic.id)) {
      steps.push(trainStep(option.topic, methodsFor(option, withoutNova)[0]));
    }
  }
  return steps.slice(0, MAX_STEPS);
}

/** Lo que se puede terminar aunque Nova no esté: una prueba de alternativas ya escrita se corrige sola. */
export const endsWithoutNova = (engine: LearningEngine) =>
  !usesNova(engine) || engine === "test_alternativas";

function examStep({ days, name }: Deadline, topics: SparkTopic[]): StudyStep {
  const covered = examTopics(name, topics).slice(0, ENGINE_TOPIC_LIMITS.test_alternativas.max);
  return {
    kind: "link",
    title: `${name ?? "Tu prueba"} es ${formatDaysAhead(days)}`,
    reason: "Haz un simulacro ahora: verás qué te falta con tiempo para arreglarlo.",
    cta: "Hacer un simulacro",
    href: `/tests/new${covered.length ? `?topic=${covered.map((t) => t.id).join(",")}` : ""}`,
    minutes: 10,
    engine: "test_alternativas",
  };
}

export function resumeStep(session: SparkLearningSession, topics: SparkTopic[]): StudyStep {
  const topic = topics.find((t) => session.topic_ids.includes(t.id));
  return {
    kind: "link",
    title: topic?.title ?? ENGINE_LABELS[session.engine],
    reason: "La dejaste a medias. Tu avance está guardado.",
    cta: "Continuar",
    href: sessionHref(session),
    sessionId: session.id,
    minutes: null,
    engine: session.engine,
  };
}

const CARDS_REASON = {
  due: "Toca hoy: es justo antes de que se te empiece a olvidar.",
  fresh: "Un primer repaso ahora mismo es lo que más te ayuda a recordar.",
  missed: "Son de lo que se te escapó en esta sesión.",
};

/** Repasar tarjetas: las de hoy (`due`), recién creadas (`fresh`) o que vuelven porque se fallaron (`missed`). */
export function cardsStep(
  count: number,
  { why = "due", topicId }: { why?: keyof typeof CARDS_REASON; topicId?: string } = {},
): StudyStep {
  const cards = count === 1 ? "1 tarjeta" : `${count} tarjetas`;
  const fresh = count === 1 ? "tu tarjeta nueva" : `tus ${cards} nuevas`;
  return {
    kind: "link",
    title: `Repasa ${why === "fresh" ? fresh : cards}`,
    reason: CARDS_REASON[why],
    cta: "Repasar",
    href: topicId ? `/flashcards/review?topic=${topicId}` : "/flashcards/review",
    minutes: Math.max(1, Math.round(count / 3)),
    engine: null,
  };
}

export function trainStep(topic: SparkTopic, choice: MethodChoice): StudyStep & { kind: "train" } {
  return {
    kind: "train",
    title: topic.title,
    reason: choice.reason,
    cta: "Empezar",
    minutes: METHOD_MINUTES[choice.engine],
    engine: choice.engine,
    topicIds: [topic.id],
  };
}

/** De memoria con este tema. El título es el método: donde se ofrece, el tema ya se sabe. */
export function recallStep(topic: SparkTopic): StudyStep & { kind: "train" } {
  return {
    ...trainStep(topic, { engine: "recall", reason: RECALL_REASON }),
    title: ENGINE_LABELS.recall,
  };
}

/** Las tarjetas de un tema: practicar las que hay o agregar más. */
export function deckStep(topic?: SparkTopic): StudyStep {
  return {
    kind: "link",
    title: "Repasa con tarjetas",
    reason: "Practica las que tienes o agrega las tuyas.",
    cta: "Repasar",
    href: topic ? deckHref(topic.id) : "/flashcards",
    minutes: null,
    engine: null,
  };
}

/** Un tema con lo que hace falta saber para elegirlo. */
export interface TopicOption {
  topic: SparkTopic;
  level: TopicLevel;
  /** Fecha del próximo repaso; null si nunca se entrenó. */
  nextReview: string | null;
  /** Hoy le toca repaso. */
  due: boolean;
}

/**
 * Tus temas, el que más lo necesita primero: con errores o por repasar, luego
 * los nuevos, luego los más flojos. Los de ejemplo van al final.
 */
export function rankTopics(
  snapshot: Pick<StudySnapshot, "topics" | "mastery" | "errors" | "completed">,
  now: Date = new Date(),
  timeZone?: string,
): TopicOption[] {
  const today = dayEnd(now, timeZone).getTime();
  const urgency = ({ level, due }: TopicOption) =>
    level.openErrors > 0 || due ? 0 : level.sessions === 0 ? 1 : 2;
  return snapshot.topics
    .map((topic): TopicOption => {
      const state = snapshot.mastery.find((m) => m.topic_id === topic.id);
      const level = topicLevel(topic.id, snapshot);
      const nextReview = level.sessions > 0 && state ? state.next_review_at : null;
      return {
        topic,
        level,
        nextReview,
        due: nextReview !== null && Date.parse(nextReview) < today,
      };
    })
    .sort(
      (a, b) =>
        Number(a.topic.is_demo) - Number(b.topic.is_demo) ||
        urgency(a) - urgency(b) ||
        a.level.score - b.level.score,
    );
}

export function topicLevel(
  topicId: string,
  data: Pick<StudySnapshot, "mastery" | "errors" | "completed">,
): TopicLevel {
  const state = data.mastery.find((m) => m.topic_id === topicId);
  return {
    score: state?.mastery_score ?? 0,
    sessions: state?.total_sessions ?? 0,
    openErrors: data.errors.filter((e) => e.topic_id === topicId).length,
    lastEngine: data.completed.find((s) => s.topic_ids.includes(topicId))?.engine ?? null,
  };
}

export function isTest(engine: LearningEngine): boolean {
  return engine === "test_alternativas" || engine === "test_desarrollo";
}

/** La pantalla donde se sigue una sesión o se ve su resultado. */
export function sessionHref(session: Pick<SparkLearningSession, "id" | "engine" | "status">): string {
  if (isTest(session.engine)) {
    return `/tests/${session.id}/${session.status === "completed" ? "results" : "take"}`;
  }
  return session.status === "completed" ? `/sessions/${session.id}/summary` : `/sessions/${session.id}`;
}
