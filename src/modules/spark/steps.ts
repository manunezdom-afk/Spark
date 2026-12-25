// Qué paso le toca a Nova en cada turno. Lo decide Spark y no la IA: si queda
// en sus manos, repite la misma pregunta, pide confirmar la postura o nunca
// cierra, y en la pantalla la sesión no avanza.

import { plainText } from "@/lib/utils/text";

import { usableContrast } from "./contrast";
import { isHintRequest } from "./conversation";
import { HUNT_ERRORS, keepRealErrors } from "./hunt";
import type {
  LearningEngine,
  OralPayload,
  PracticePayload,
  SocraticLayerPayload,
  SparkSessionTurn,
  TurnPayload,
} from "./types";

/** Lo que hace Nova en cada turno, en orden. El último cierra la sesión. */
const SCRIPTS: Record<LearningEngine, readonly string[]> = {
  socratic: [
    "Capa 1, superficie: tu primera pregunta.",
    "Capa 2, causas: una pregunta nueva que parta de lo que respondió.",
    "Capa 3, límites: una pregunta nueva sobre cuándo deja de cumplirse.",
    "Capa 4, síntesis: pídele la regla mínima que se sostiene con todo lo anterior.",
    "Cierre: la regla que construyó y las brechas que quedaron. Sin preguntas.",
  ],
  feynman: [
    "Ronda 1: pídele que te explique el tema.",
    "Ronda 2: una pregunta nueva sobre lo que quedó sin explicar.",
    "Ronda 3: otra pregunta nueva.",
    "Ronda 4, cierre: cuenta lo que entendiste. Sin preguntas.",
  ],
  contrast: [
    "Las dos ideas que se confunden y los casos para distinguirlas.",
    "El cierre: corrige su diferencia y los casos que falló, sin bloque JSON.",
  ],
  practice: [
    "Ejercicio 1, con ejemplo: uno resuelto paso a paso y otro parecido, ya empezado.",
    "Corrige el ejercicio 1 y da el ejercicio 2, con menos ayuda.",
    "Corrige el ejercicio 2 y da el ejercicio 3, sin pasos hechos y con un cambio.",
    "Cierre: corrige el ejercicio 3 y haz el balance. Sin ejercicios nuevos.",
  ],
  oral: [
    "Pregunta 1 de 4.",
    "Corrige la respuesta 1 y haz la pregunta 2 de 4, de otra parte del material.",
    "Corrige la respuesta 2 y haz la pregunta 3 de 4, de otra parte del material.",
    "Corrige la respuesta 3 y haz la pregunta 4 de 4, la más exigente.",
    "Cierre: corrige la respuesta 4 y haz el balance del examen. Sin preguntas.",
  ],
  debugger: [
    "El texto con los 3 errores plantados.",
    "El veredicto de su revisión, sin bloque JSON.",
  ],
  // De memoria y Completar no usan a Nova.
  recall: [],
  cloze: [],

  // Ya no se ofrecen: es para terminar una sesión que quedó abierta.
  devils_advocate: [
    "Ronda 0, apertura: pídele su postura.",
    "Ronda 1: ataca la postura tal como la declaró. No le pidas que la confirme ni la ajuste.",
    "Ronda 2: la segunda objeción, con un argumento nuevo.",
    "Ronda 3, veredicto: fuera del papel y sin preguntas.",
  ],
  bridge_builder: [
    "Apertura: presenta los temas, todavía sin conexiones.",
    "Conexión 1 de 3.",
    "Conexión 2 de 3, con conceptos distintos.",
    "Conexión 3 de 3, con conceptos distintos.",
    "Cierre: el mapa final, con el bloque `graph_node`. Sin preguntas.",
  ],
  roleplay: [
    "Acto 1, apertura.",
    "Acto 2, tensión: la escena avanza con lo que hizo, aunque haya sido poco. No repitas la decisión anterior.",
    "Acto 3, decisión: un dilema nuevo; tiene que elegir una sola opción y defenderla.",
    "Acto 4, cierre: fuera del personaje y sin preguntas.",
  ],

  // Las pruebas usan /api/tests/*, no el flujo de sesión.
  test_alternativas: [],
  test_desarrollo: [],
};

const HINT_SCRIPT =
  "Pidió una pista: un solo puntero mínimo sobre la pregunta que ya le hiciste, sin revelar la respuesta. No avances.";

export interface Step {
  /** Turno de Nova que toca ahora; el primero es 1. */
  number: number;
  /** Es el último: Nova cierra y ya no pregunta. */
  closing: boolean;
  /** Pidió una pista: Nova sigue en la misma pregunta. */
  hint: boolean;
}

/** El paso que toca, contando las respuestas que ya dio. */
export function currentStep(engine: LearningEngine, turns: SparkSessionTurn[]): Step {
  const total = SCRIPTS[engine].length;
  let number = 1;
  let asked = false;
  for (const turn of turns) {
    if (turn.role === "assistant") asked = true;
    else if (asked && !isHintRequest(turn.content)) {
      number += 1;
      asked = false;
    }
  }
  const last = turns.at(-1);
  return {
    number: Math.min(number, total),
    closing: number >= total,
    hint: last?.role === "user" && isHintRequest(last.content),
  };
}

/** Indicación que acompaña al último mensaje, para que Nova dé justo ese paso. */
export function stepNote(engine: LearningEngine, step: Step): string {
  const script = SCRIPTS[engine];
  const brief = step.hint ? HINT_SCRIPT : script[step.number - 1];
  return brief ? `Te toca el paso ${step.number} de ${script.length}. ${brief}` : "";
}

/**
 * Todo el material viene en el primer turno: sin su bloque no hay nada que
 * mostrar, y el cierre es solo texto. Los demás se defienden con el texto.
 */
export const isOneShot = (engine: LearningEngine): boolean =>
  engine === "debugger" || engine === "contrast";

/** ¿Este turno tiene que traer un bloque estructurado? */
export function expectsPayload(engine: LearningEngine, step: Step): boolean {
  return SCRIPTS[engine].length > 0 && !(isOneShot(engine) && step.closing);
}

/**
 * Deja el bloque en el paso que toca. Devuelve null si su contenido es de otro
 * paso: repite una pregunta, sigue objetando en el cierre o cierra antes.
 */
export function fitToStep(
  payload: TurnPayload | null,
  step: Step,
  turns: SparkSessionTurn[],
): TurnPayload | null {
  const { number, closing } = step;
  switch (payload?.type) {
    case "socratic_layer": {
      const asked = turns
        .map((t) => t.payload)
        .filter((p): p is SocraticLayerPayload => p?.type === "socratic_layer");
      const open = asked.at(-1);
      if (step.hint && open) {
        return { ...payload, layer: open.layer, question: open.question, is_hint: true };
      }
      if (closing) {
        if (!payload.closing_summary?.trim()) return null;
        return { ...payload, layer: 4, question: "Cierre", is_hint: false };
      }
      const question = plainText(payload.question);
      const repeated = asked.some((p) => plainText(p.question) === question);
      if (repeated || question === "cierre") return null;
      const layer = number as SocraticLayerPayload["layer"];
      return { ...payload, layer, closing_summary: null, is_hint: false };
    }
    case "defend_volley":
      if (Boolean(payload.is_verdict) !== closing) return null;
      return { ...payload, round: number - 1 };
    case "bridge_proposal":
      if (closing) return null;
      if (number > 1 && !(payload.concept_a && payload.concept_b && payload.mechanism)) return null;
      return { ...payload, proposal_index: number - 1 };
    case "graph_node":
      return closing ? payload : null;
    case "roleplay_scene":
      if (Boolean(payload.is_debrief) !== closing) return null;
      return { ...payload, act: number as typeof payload.act };
    case "feynman":
      if (closing) return { ...payload, round: number, child_question: null };
      return payload.child_question?.trim() ? { ...payload, round: number } : null;
    case "debugger": {
      const hunt = keepRealErrors(payload);
      return number === 1 && hunt.errors.length ? hunt : null;
    }
    case "contrast":
      return number === 1 ? usableContrast(payload) : null;
    case "practice": {
      if (closing) return { ...payload, round: number, exercise: null, example: null, hint: null };
      const example = number === 1 ? payload.example : null;
      // El último va por su cuenta: aquí los pasos hechos serían ayuda.
      const given_steps = number < SCRIPTS.practice.length - 1 ? payload.given_steps : [];
      return isNew(payload.exercise, turns, "practice")
        ? { ...payload, round: number, example, given_steps }
        : null;
    }
    case "oral":
      if (closing) return { ...payload, number, question: null };
      return isNew(payload.question, turns, "oral") ? { ...payload, number } : null;
    default:
      return null;
  }
}

/** Hay algo que responder y no es lo mismo que ya se pidió. */
function isNew(asked: string | null, turns: SparkSessionTurn[], type: "practice" | "oral"): boolean {
  const text = plainText(asked ?? "");
  const before = turns
    .map((t) => t.payload)
    .filter((p): p is PracticePayload | OralPayload => p?.type === type)
    .map((p) => plainText((p.type === "practice" ? p.exercise : p.question) ?? ""));
  return text !== "" && !before.includes(text);
}

/** ¿Vale la pena pedirle el bloque otra vez? Cazar errores promete 3. */
export function needsRepair(engine: LearningEngine, step: Step, payload: TurnPayload | null): boolean {
  if (!expectsPayload(engine, step)) return false;
  return !payload || (payload.type === "debugger" && payload.errors.length < HUNT_ERRORS);
}
