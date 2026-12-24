// Funciones puras sobre los turnos de una sesión, compartidas por el servidor
// (qué se le manda a la IA) y las pantallas (en qué punto va la sesión).

import type { LearningEngine, SendMessageRequest, SparkSessionTurn } from "./types";

/** Largo máximo de una respuesta del usuario. */
export const MAX_ANSWER_CHARS = 8000;

type Message = { role: "user" | "assistant"; content: string };

const KICKOFF: Message = { role: "user", content: "Inicia la sesión." };

/**
 * Convierte los turnos guardados en la conversación que lee la IA.
 * - Siempre empieza con un mensaje del usuario: el arranque no se guarda en
 *   la base, así que se repone aquí en cada turno.
 * - El payload vuelve a su bloque JSON para que Nova recuerde qué preguntó y
 *   mantenga el formato.
 */
export function buildConversation(turns: SparkSessionTurn[]): Message[] {
  const messages: Message[] = [KICKOFF];
  for (const turn of turns) {
    const text = turn.content.trim();
    if (turn.role === "assistant") {
      const block = turn.payload
        ? `\`\`\`json\n${JSON.stringify(turn.payload, null, 2)}\n\`\`\``
        : "";
      const content = [text, block].filter(Boolean).join("\n\n");
      if (content) messages.push({ role: "assistant", content });
    } else if (text) {
      messages.push({ role: "user", content: text });
    }
  }
  return messages;
}

/**
 * Qué hacer con lo que manda la pantalla, según lo que ya está guardado:
 * - `save`: es una respuesta nueva. Se guarda y Nova contesta.
 * - `reply`: no hay nada nuevo que guardar, pero falta la respuesta de Nova.
 * - `sync`: no falta nada; la pantalla iba atrasada y solo hay que ponerla al día.
 *
 * Una pantalla se atrasa al volver atrás, si la conexión se corta justo después
 * de guardar o si la sesión siguió en otro dispositivo. Lo que mande entonces
 * no se guarda: contestaría una pregunta que ya no es la que está en curso.
 */
export function planMessage(
  request: SendMessageRequest,
  saved: SparkSessionTurn[],
): "save" | "reply" | "sync" {
  // Las versiones anteriores de la app empezaban con un mensaje «[Inicio]».
  const nothingNew = request.retry === true || request.content?.trim().startsWith("[Inicio]");
  const behind = request.known !== undefined && request.known < saved.length;
  if (!nothingNew && !behind) return "save";
  return saved.at(-1)?.role === "assistant" ? "sync" : "reply";
}

/** ¿El próximo turno de Nova tiene que traer un bloque estructurado? */
export function needsPayload(engine: LearningEngine, history: SparkSessionTurn[]): boolean {
  // En Cazar errores solo el primer turno lo lleva: el veredicto es texto.
  if (engine === "debugger") return !history.some((t) => t.role === "assistant");
  return engine !== "test_alternativas" && engine !== "test_desarrollo";
}

/** Marca con la que el usuario pide una pista (no cuenta como respuesta). */
export const HINT_PREFIX = "[Pista]";
export const HINT_MESSAGE = `${HINT_PREFIX} Dame una sola pista, mínima.`;

export function isHintRequest(content: string): boolean {
  // La segunda forma es la que guardaban las sesiones anteriores.
  return content.startsWith(HINT_PREFIX) || /^pista, por favor/i.test(content.trim());
}
