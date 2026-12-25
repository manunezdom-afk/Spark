/** Respuestas de Nova por persona y día. Sin cuenta hay para probar de verdad. */
const DAILY_AI_LIMIT = 100;
const GUEST_DAILY_AI_LIMIT = 30;

/** Desde aquí conviene avisar: alcanza justo para una sesión más. */
const LOW_AI_USES = 12;

export interface AiUsage {
  left: number;
  limit: number;
  guest: boolean;
}

export function aiUsage(used: number, guest: boolean): AiUsage {
  const limit = guest ? GUEST_DAILY_AI_LIMIT : DAILY_AI_LIMIT;
  return { left: Math.max(0, limit - used), limit, guest };
}

export const isLow = ({ left }: AiUsage): boolean => left <= LOW_AI_USES;

export const LIMIT_MESSAGE =
  "Se acabaron tus respuestas de Nova por hoy. Mañana sigues donde quedaste.";
export const GUEST_LIMIT_MESSAGE =
  "Se acabaron tus respuestas de Nova sin cuenta. Crea una y sigue donde quedaste.";

export const limitMessage = ({ guest }: AiUsage): string =>
  guest ? GUEST_LIMIT_MESSAGE : LIMIT_MESSAGE;

export const isLimitMessage = (message: string | null): message is string =>
  message === LIMIT_MESSAGE || message === GUEST_LIMIT_MESSAGE;

/** A Nova le falta saldo o está mal configurada: nadie puede usarla. */
export const NOVA_DOWN_MESSAGE = "Nova no está disponible en este momento.";

/** Insistir no sirve: hay que ofrecer lo que funciona sin ella. */
export const isNovaOut = (message: string | null): message is string =>
  message === NOVA_DOWN_MESSAGE || isLimitMessage(message);

/** Se avisa una vez al acercarse y otra en la última, no en cada turno. */
export function lowUsageWarning({ left }: AiUsage): string | null {
  if (left === LOW_AI_USES) return `Te quedan ${left} respuestas de Nova por hoy.`;
  if (left === 1) return "Te queda una respuesta de Nova por hoy. Termina la sesión para ver tu nota.";
  return null;
}
