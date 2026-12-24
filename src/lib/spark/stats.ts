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
 * Estima minutos invertidos a partir del número total de turns.
 * Heurística empírica: ~1.5 min por turn (incluye lectura + respuesta).
 * 0 turns → 0 minutos.
 */
export function estimateMinutes(turnCount: number): number {
  if (turnCount <= 0) return 0;
  return Math.round(turnCount * 1.5);
}

/**
 * Cuenta sesiones cuya ended_at cae dentro de los últimos N días
 * desde `now`. Día completo (00:00 a 23:59).
 */
export function countSessionsInLastDays(
  sessions: SessionLike[],
  days: number,
  now: Date = new Date(),
  timeZone?: string,
): number {
  const first = shiftDay(dayKey(now, timeZone), -(days - 1));
  return sessions.filter((s) => s.ended_at && dayKey(new Date(s.ended_at), timeZone) >= first)
    .length;
}
