// Punto único de contacto con la IA: qué modelo usa cada tarea, cómo se lee
// una respuesta y qué se le dice al usuario cuando algo falla. Los modelos se
// pueden cambiar con variables de entorno, sin tocar código.

import Anthropic from "@anthropic-ai/sdk";

import { NOVA_DOWN_MESSAGE } from "@/lib/spark/limits";

/** Conduce las sesiones y las evalúa. */
export const COACH_MODEL = process.env.SPARK_COACH_MODEL ?? "claude-sonnet-4-6";

/** Tareas cortas: tarjetas, pruebas, resúmenes y ayuda. */
export const FAST_MODEL = process.env.SPARK_FAST_MODEL ?? "claude-haiku-4-5-20251001";

export function getClaudeClient(): Anthropic {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });
}

/** Junta el texto de una respuesta completa. */
export function readText(message: Anthropic.Message): string {
  return message.content
    .map((block) => (block.type === "text" ? block.text : ""))
    .join("")
    .trim();
}

/** Error con un mensaje que se puede mostrar tal cual en pantalla. */
export class UserFacingError extends Error {}

/**
 * Traduce un fallo técnico a una frase útil para el usuario. El detalle
 * técnico va al registro del servidor, nunca a la pantalla.
 */
export function friendlyAIError(err: unknown): string {
  if (err instanceof UserFacingError) return err.message;

  if (err instanceof Anthropic.APIConnectionError) {
    return "No pude conectar con Nova. Revisa tu conexión e intenta de nuevo.";
  }
  // Clave vencida, modelo retirado o sin saldo: no se arregla reintentando.
  if (
    err instanceof Anthropic.AuthenticationError ||
    err instanceof Anthropic.PermissionDeniedError ||
    err instanceof Anthropic.NotFoundError ||
    (err instanceof Anthropic.APIError && /credit balance/i.test(err.message))
  ) {
    return NOVA_DOWN_MESSAGE;
  }
  if (err instanceof Anthropic.RateLimitError) {
    return "Nova tiene mucha demanda ahora mismo. Espera unos segundos e intenta de nuevo.";
  }
  if (err instanceof Anthropic.APIError) {
    if (err.status === 529 || (err.status ?? 0) >= 500 || /overloaded/i.test(err.message)) {
      return "Nova tiene mucha demanda ahora mismo. Espera unos segundos e intenta de nuevo.";
    }
  }
  return "Nova no pudo responder. Intenta de nuevo en unos segundos.";
}
