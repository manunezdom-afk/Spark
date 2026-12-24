// Qué paso le toca a Nova en cada turno. Lo decide Spark y no la IA: si queda
// en sus manos, repite la misma pregunta, pide confirmar la postura o nunca
// cierra, y en la pantalla la sesión no avanza.

import { plainText } from "@/lib/utils/text";

import { isHintRequest } from "./conversation";
import { HUNT_ERRORS, keepRealErrors } from "./hunt";
import type { LearningEngine, SocraticLayerPayload, SparkSessionTurn, TurnPayload } from "./types";

/** Lo que hace Nova en cada turno, en orden. El último cierra la sesión. */
const SCRIPTS: Record<LearningEngine, readonly string[]> = {
  socratic: [
    "Capa 1, superficie: tu primera pregunta.",
    "Capa 2, causas: una pregunta nueva que parta de lo que respondió.",
    "Capa 3, límites: una pregunta nueva sobre cuándo deja de cumplirse.",
    "Capa 4, síntesis: pídele la regla mínima que se sostiene con todo lo anterior.",
    "Cierre: la regla que construyó y las brechas que quedaron. Sin preguntas.",
  ],
  debugger: [
    "El texto con los 3 errores plantados.",
    "El veredicto de su revisión, sin bloque JSON.",
  ],
  devils_advocate: [
    "Ronda 0, apertura: pídele su postura.",
    "Ronda 1: ataca la postura tal como la declaró. No le pidas que la confirme ni la ajuste.",
    "Ronda 2: la segunda objeción, distinta de la primera.",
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
    "Acto 3, decisión: tiene que elegir una sola opción y defenderla.",
    "Acto 4, cierre: fuera del personaje y sin preguntas.",
  ],
  feynman: [
    "Ronda 1: pídele que te explique el tema.",
    "Ronda 2: una pregunta nueva sobre lo que quedó sin explicar.",
    "Ronda 3: otra pregunta nueva.",
    "Ronda 4, cierre: cuenta lo que entendiste. Sin preguntas.",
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
  return brief ? `<turno>${step.number} de ${script.length}. ${brief}</turno>` : "";
}

/** ¿Este turno tiene que traer un bloque estructurado? */
export function expectsPayload(engine: LearningEngine, step: Step): boolean {
  return SCRIPTS[engine].length > 0 && !(engine === "debugger" && step.closing);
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
      if (closing) {
        return payload.child_summary?.trim() ? { ...payload, round: number, child_question: null } : null;
      }
      return payload.child_question?.trim() ? { ...payload, round: number, child_summary: null } : null;
    case "debugger": {
      const hunt = keepRealErrors(payload);
      return number === 1 && hunt.errors.length ? hunt : null;
    }
    default:
      return null;
  }
}

/** ¿Vale la pena pedirle el bloque otra vez? Cazar errores promete 3. */
export function needsRepair(engine: LearningEngine, step: Step, payload: TurnPayload | null): boolean {
  if (!expectsPayload(engine, step)) return false;
  return !payload || (payload.type === "debugger" && payload.errors.length < HUNT_ERRORS);
}
