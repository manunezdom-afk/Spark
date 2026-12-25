// Funciones puras para computar estadísticas de aprendizaje.
// Todas son testables sin DB y sin React. Trabajan sobre el shape
// mínimo necesario (no el full SparkLearningSession) para poder ser
// usadas también desde tests con fixtures.

import { dayKey, shiftDay } from "@/lib/time/days";

export interface SessionLike {
  ended_at: string | null;
}

/**
 * Racha — días consecutivos terminando hoy (o ayer si hoy no hay)
 * con al menos una sesión completada. Cuenta hacia atrás hasta el
 * primer día sin sesión.
 *
 * Ejemplos:
 *   - hoy + ayer + anteayer  → 3
 *   - solo hoy               → 1
 *   - ayer + anteayer (no hoy) → 2
 *   - vacío                  → 0
 */
export function computeStreak(
  sessions: SessionLike[],
  now: Date = new Date(),
  timeZone?: string,
): number {
  const days = new Set<string>();
  for (const s of sessions) {
    if (s.ended_at) days.add(dayKey(new Date(s.ended_at), timeZone));
  }

  // Si hoy no hay sesión, se empieza a contar desde ayer.
  let day = dayKey(now, timeZone);
  if (!days.has(day)) day = shiftDay(day, -1);

  let streak = 0;
  while (days.has(day)) {
    streak += 1;
    day = shiftDay(day, -1);
  }
  return streak;
}

/** La racha más larga dentro de esos días. */
export function longestStreak(days: { count: number }[]): number {
  let best = 0;
  let run = 0;
  for (const { count } of days) {
    run = count > 0 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/**
 * Bucketea sesiones por día para el heatmap. Devuelve un array de
 * `days` elementos en orden cronológico ascendente: el último es
 * HOY, el primero es hoy - (days - 1).
 */
export function bucketByDay(
  sessions: SessionLike[],
  days = 84,
  now: Date = new Date(),
  timeZone?: string,
): { date: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const s of sessions) {
    if (!s.ended_at) continue;
    const key = dayKey(new Date(s.ended_at), timeZone);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const today = dayKey(now, timeZone);
  return Array.from({ length: days }, (_, i) => {
    const date = shiftDay(today, i - (days - 1));
    return { date, count: counts.get(date) ?? 0 };
  });
}

/**
 * Más de esto entre dos turnos es una pausa, no estudio. Una prueba tiene solo
 * dos turnos (preguntas y resultado), así que admite un tramo más largo.
 */
const MAX_GAP_MINUTES = { session: 10, test: 45 };

/**
 * Minutos de estudio según la hora de los turnos. Las pausas largas cuentan
 * solo hasta el máximo: dejarla abierta una noche no suma horas.
 */
export function activeMinutes(times: string[], kind: "session" | "test" = "session"): number {
  const sorted = times.map((t) => Date.parse(t)).sort((a, b) => a - b);
  let total = 0;
  for (let i = 1; i < sorted.length; i += 1) {
    total += Math.min((sorted[i] - sorted[i - 1]) / 60_000, MAX_GAP_MINUTES[kind]);
  }
  return sorted.length ? Math.max(1, Math.round(total)) : 0;
}
