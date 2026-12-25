// En qué punto va una sesión, leído de sus turnos. Funciones puras: las
// pantallas solo dibujan lo que sale de aquí.
//
// Regla común a los métodos por turnos: lo que Nova evalúa en un turno
// (nota, comentario, calidad) habla de la respuesta ANTERIOR del usuario.

import { isHintRequest } from "./conversation";
import { splitSentences } from "./hunt";
import type {
  BridgeProposalPayload,
  DefendVolleyPayload,
  FeynmanPayload,
  GraphNodePayload,
  OralPayload,
  PracticePayload,
  RoleplayScenePayload,
  SocraticLayerPayload,
  SparkSessionTurn,
  TurnPayload,
} from "./types";

type PayloadOf<T extends TurnPayload["type"]> = Extract<TurnPayload, { type: T }>;

function payloadOf<T extends TurnPayload["type"]>(
  turn: SparkSessionTurn,
  type: T,
): PayloadOf<T> | null {
  return turn.payload?.type === type ? (turn.payload as PayloadOf<T>) : null;
}

/** Quita la etiqueta inicial («[Defender] Sostengo mi posición.») del mensaje. */
export function messageBody(content: string): string {
  return content.replace(/^\[[^\]]+\][^\n]*\n+/, "").replace(/^\[[^\]]+\]\s*/, "").trim();
}

/** Quita las preguntas de un texto: la del turno ya se muestra aparte, en grande. */
export function withoutQuestions(text: string): string {
  return text
    .split("\n")
    .map((line) =>
      line.includes("?")
        ? splitSentences(line).filter((sentence) => !sentence.includes("?")).join(" ")
        : line,
    )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Quita solo la pregunta con la que termina un texto, que se muestra aparte. */
export function withoutLastQuestion(text: string): string {
  const lines = text.trim().split("\n");
  const sentences = splitSentences(lines.pop() ?? "");
  while (sentences.at(-1)?.includes("?")) sentences.pop();
  return [...lines, sentences.join(" ")].join("\n").trim();
}

/** Etiqueta con la que el usuario marcó su jugada, en minúsculas. */
export function messageTag(content: string): string | null {
  return content.match(/^\[([^\]]+)\]/)?.[1]?.toLowerCase() ?? null;
}

// ── Preguntas guiadas ────────────────────────────────────────

export const SOCRATIC_LAYERS = ["Superficie", "Causas", "Límites", "Síntesis"] as const;

export interface SocraticStep {
  layer: number;
  question: string;
  answer: string | null;
  grade: number | null;
  note: string | null;
}

export interface SocraticProgress {
  steps: SocraticStep[];
  /** Pregunta que espera respuesta. */
  open: (SocraticStep & { intro: string; hint: string | null }) | null;
  closing: { text: string; summary: string | null; gaps: string[] } | null;
}

const isSocraticClosing = (p: SocraticLayerPayload) =>
  Boolean(p.closing_summary) || p.question.trim().toLowerCase() === "cierre";

export function readSocratic(turns: SparkSessionTurn[]): SocraticProgress {
  const progress: SocraticProgress = { steps: [], open: null, closing: null };

  for (const turn of turns) {
    const open = progress.open;
    if (turn.role === "user") {
      if (!open || isHintRequest(turn.content)) continue;
      const { layer, question, grade, note } = open;
      progress.steps.push({ layer, question, grade, note, answer: turn.content });
      progress.open = null;
      continue;
    }
    if (turn.role !== "assistant" || turn.payload?.type === "score") continue;

    const payload = payloadOf(turn, "socratic_layer");
    // Una pista no abre otra pregunta: acompaña a la que ya estaba.
    if (open && (payload?.is_hint || payload?.question === open.question)) {
      progress.open = { ...open, hint: turn.content || open.hint };
      continue;
    }
    const last = progress.steps.at(-1);
    if (payload && last && last.grade === null) {
      last.grade = payload.prior_answer_grade;
      last.note = payload.prior_answer_note;
    }
    // Tras la última capa solo queda el cierre, aunque llegue sin su bloque.
    const isClosing = payload
      ? isSocraticClosing(payload)
      : progress.steps.length >= SOCRATIC_LAYERS.length;
    if (isClosing) {
      progress.closing = {
        text: turn.content,
        summary: payload?.closing_summary ?? null,
        gaps: payload?.gaps_detected ?? [],
      };
      progress.open = null;
      continue;
    }
    progress.open = {
      layer: payload?.layer ?? Math.min(SOCRATIC_LAYERS.length, progress.steps.length + 1),
      question: payload?.question ?? turn.content,
      // La pregunta ya se muestra en grande: el texto queda como entrada.
      intro: payload ? withoutQuestions(turn.content.replace(payload.question, "")) : "",
      hint: null,
      answer: null,
      grade: null,
      note: null,
    };
  }

  return progress;
}

// ── Cazar errores y Comparar ─────────────────────────────────

/** Los métodos de un solo envío: lo que hay que resolver, lo que respondió y la corrección. */
export interface OneShot<P> {
  briefing: P | null;
  /** El mensaje con el que envió su trabajo. */
  report: string | null;
  verdict: string | null;
}

function readOneShot<T extends "debugger" | "contrast">(
  turns: SparkSessionTurn[],
  type: T,
): OneShot<PayloadOf<T>> {
  const progress: OneShot<PayloadOf<T>> = { briefing: null, report: null, verdict: null };
  for (const turn of turns) {
    if (turn.role === "assistant" && !progress.briefing) {
      progress.briefing = payloadOf(turn, type);
    } else if (turn.role === "user" && progress.briefing && !progress.report) {
      progress.report = turn.content;
    } else if (turn.role === "assistant" && progress.report && !progress.verdict) {
      progress.verdict = turn.content || null;
    }
  }
  return progress;
}

export const readHunt = (turns: SparkSessionTurn[]) => readOneShot(turns, "debugger");
export const readContrast = (turns: SparkSessionTurn[]) => readOneShot(turns, "contrast");

// ── Resolver ejercicios y Examen oral ────────────────────────

export const PRACTICE_ROUNDS = ["Con ejemplo", "Con menos ayuda", "Por tu cuenta"] as const;
export const ORAL_QUESTIONS = ["Pregunta 1", "Pregunta 2", "Pregunta 3", "Pregunta 4"] as const;

/** Lo que pide Nova en un turno, lo que respondió y cómo lo corrigió en el siguiente. */
export interface Round<P> {
  number: number;
  /** El bloque con lo que se pide; null si no llegó, y entonces vale el texto. */
  asked: P | null;
  text: string;
  answer: string | null;
  review: { text: string; payload: P | null } | null;
}

export interface Rounds<P> {
  past: Round<P>[];
  open: Round<P> | null;
  /** Nova ya corrigió la última respuesta: no queda nada por contestar. */
  closed: boolean;
}

function readRounds<T extends "practice" | "oral">(
  turns: SparkSessionTurn[],
  type: T,
  total: number,
): Rounds<PayloadOf<T>> {
  const progress: Rounds<PayloadOf<T>> = { past: [], open: null, closed: false };
  for (const turn of turns) {
    if (turn.role === "user") {
      if (progress.open) progress.past.push({ ...progress.open, answer: turn.content });
      progress.open = null;
      continue;
    }
    if (turn.role !== "assistant" || turn.payload?.type === "score") continue;

    const payload = payloadOf(turn, type);
    const last = progress.past.at(-1);
    if (last && !last.review) last.review = { text: turn.content, payload };
    progress.closed = progress.past.length >= total;
    progress.open = progress.closed
      ? null
      : {
          number: progress.past.length + 1,
          asked: payload,
          text: turn.content,
          answer: null,
          review: null,
        };
  }
  return progress;
}

export const readPractice = (turns: SparkSessionTurn[]): Rounds<PracticePayload> =>
  readRounds(turns, "practice", PRACTICE_ROUNDS.length);
export const readOral = (turns: SparkSessionTurn[]): Rounds<OralPayload> =>
  readRounds(turns, "oral", ORAL_QUESTIONS.length);

// ── Defender postura ─────────────────────────────────────────

export const DUEL_ROUNDS = ["Postura", "Objeción I", "Objeción II", "Veredicto"] as const;
const LAST_DUEL_ROUND = 3;

export interface DuelRound {
  round: number;
  attack: DefendVolleyPayload | null;
  /** Lo que dice Nova, sin la pregunta final cuando se muestra aparte. */
  text: string;
  answer: string | null;
  /** Lo que valió la respuesta de esta ronda. */
  score: number | null;
  note: string | null;
}

export interface DuelProgress {
  rounds: DuelRound[];
  open: DuelRound | null;
  verdict: DuelRound | null;
}

export function readDuel(turns: SparkSessionTurn[]): DuelProgress {
  const rounds: DuelRound[] = [];
  let open: DuelRound | null = null;
  let verdict: DuelRound | null = null;

  for (const turn of turns) {
    if (turn.role === "user") {
      if (!open) continue;
      rounds.push({ ...open, answer: turn.content });
      open = null;
      continue;
    }
    if (turn.role !== "assistant" || turn.payload?.type === "score") continue;

    const attack = payloadOf(turn, "defend_volley");
    const last = rounds.at(-1);
    if (attack && last && last.score === null) {
      last.score = attack.solidity_score;
      last.note = attack.prior_defense_note;
    }
    const round = attack?.round ?? rounds.length;
    const said = attack?.closing_question ? withoutLastQuestion(turn.content) : turn.content;
    const next: DuelRound = {
      round,
      attack,
      text: said || attack?.objection || "",
      answer: null,
      score: null,
      note: null,
    };
    if (attack?.is_verdict || round >= LAST_DUEL_ROUND) {
      verdict = next;
      open = null;
    } else {
      open = next;
    }
  }

  return { rounds, open, verdict };
}

// ── Conectar temas ───────────────────────────────────────────

const BRIDGES = 3;
const EMPTY_MAP: GraphNodePayload = { type: "graph_node", nodes: [], edges: [] };

export type BridgeQuality = NonNullable<BridgeProposalPayload["prior_quality"]>;

export interface Bridge {
  index: number;
  proposal: BridgeProposalPayload | null;
  text: string;
  answer: string | null;
  /** Calidad de la respuesta que dio el usuario a ESTA conexión. */
  quality: BridgeQuality | null;
}

export interface BridgeProgress {
  opening: { text: string; answered: boolean } | null;
  bridges: Bridge[];
  open: Bridge | null;
  closing: { text: string; graph: GraphNodePayload } | null;
}

export function readBridges(turns: SparkSessionTurn[]): BridgeProgress {
  const progress: BridgeProgress = { opening: null, bridges: [], open: null, closing: null };

  for (const turn of turns) {
    if (turn.role === "user") {
      if (progress.open) {
        progress.bridges.push({ ...progress.open, answer: turn.content });
        progress.open = null;
      } else if (progress.opening) {
        progress.opening.answered = true;
      }
      continue;
    }
    if (turn.role !== "assistant" || turn.payload?.type === "score") continue;

    const proposal = payloadOf(turn, "bridge_proposal");
    // Tras la última conexión solo queda el mapa, aunque llegue sin su bloque.
    const graph =
      payloadOf(turn, "graph_node") ??
      (!proposal && progress.bridges.length >= BRIDGES ? EMPTY_MAP : null);
    const last = progress.bridges.at(-1);
    const quality = graph?.prior_quality ?? proposal?.prior_quality ?? null;
    if (last && last.quality === null) last.quality = quality;

    if (graph) {
      progress.closing = { text: turn.content, graph };
      progress.open = null;
      continue;
    }
    const isOpening = proposal ? proposal.proposal_index === 0 : !progress.opening;
    if (isOpening && !progress.opening) {
      progress.opening = { text: turn.content || proposal?.mechanism || "", answered: false };
      continue;
    }
    progress.open = {
      index: progress.bridges.length + 1,
      proposal,
      text: turn.content,
      answer: null,
      quality: null,
    };
  }

  return progress;
}

// ── Caso real ────────────────────────────────────────────────

export const CASE_ACTS = ["Apertura", "Tensión", "Decisión", "Cierre"] as const;
const LAST_ACT = 4;

export interface CaseAct {
  act: number;
  scene: RoleplayScenePayload | null;
  text: string;
  move: string | null;
}

export interface CaseProgress {
  acts: CaseAct[];
  open: CaseAct | null;
  debrief: CaseAct | null;
}

export function readCase(turns: SparkSessionTurn[]): CaseProgress {
  const acts: CaseAct[] = [];
  let open: CaseAct | null = null;
  let debrief: CaseAct | null = null;

  for (const turn of turns) {
    if (turn.role === "user") {
      if (!open) continue;
      acts.push({ ...open, move: turn.content });
      open = null;
      continue;
    }
    if (turn.role !== "assistant" || turn.payload?.type === "score") continue;

    const scene = payloadOf(turn, "roleplay_scene");
    const act = scene?.act ?? Math.min(LAST_ACT, acts.length + 1);
    const next: CaseAct = { act, scene, text: turn.content || scene?.scene_text || "", move: null };
    if (scene?.is_debrief || act >= LAST_ACT) {
      debrief = next;
      open = null;
    } else {
      open = next;
    }
  }

  return { acts, open, debrief };
}

// ── Método Feynman ───────────────────────────────────────────

export const FEYNMAN_ROUNDS = ["Primera vez", "Más simple", "El detalle", "Cierre"] as const;
const LAST_FEYNMAN_ROUND = 4;

export interface FeynmanRound {
  round: number;
  payload: FeynmanPayload | null;
  /** Lo que dice el niño, sin la pregunta final cuando se muestra aparte. */
  text: string;
  explanation: string | null;
  /** Qué tan simple fue la explicación de esta ronda. */
  simplicity: number | null;
  jargon: string[];
}

export interface FeynmanProgress {
  rounds: FeynmanRound[];
  open: FeynmanRound | null;
  closing: FeynmanRound | null;
}

export function readFeynman(turns: SparkSessionTurn[]): FeynmanProgress {
  const rounds: FeynmanRound[] = [];
  let open: FeynmanRound | null = null;
  let closing: FeynmanRound | null = null;

  for (const turn of turns) {
    if (turn.role === "user") {
      if (!open) continue;
      rounds.push({ ...open, explanation: turn.content });
      open = null;
      continue;
    }
    if (turn.role !== "assistant" || turn.payload?.type === "score") continue;

    const payload = payloadOf(turn, "feynman");
    const last = rounds.at(-1);
    if (payload && last && last.simplicity === null) {
      last.simplicity = payload.simplicity_score;
      last.jargon = payload.jargon_detected ?? [];
    }
    const round = payload?.round ?? Math.min(LAST_FEYNMAN_ROUND, rounds.length + 1);
    const next: FeynmanRound = {
      round,
      payload,
      text: payload?.child_question ? withoutLastQuestion(turn.content) : turn.content,
      explanation: null,
      simplicity: null,
      jargon: [],
    };
    if (round >= LAST_FEYNMAN_ROUND) {
      closing = next;
      open = null;
    } else {
      open = next;
    }
  }

  return { rounds, open, closing };
}

// ── Comunes ──────────────────────────────────────────────────

/** Promedio entero de las notas que existan, o null si no hay ninguna. */
export function averageGrade(grades: (number | null)[]): number | null {
  const valid = grades.filter((g): g is number => typeof g === "number");
  if (!valid.length) return null;
  return Math.round(valid.reduce((sum, g) => sum + g, 0) / valid.length);
}
