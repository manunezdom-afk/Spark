// Constancia: racha, semana en curso y mapa de actividad. Junta las
// consultas con las funciones puras de stats.ts.

import { getCompletedSessionsLast, getTurnTimes } from "@/lib/spark/queries";
import { activeMinutes, bucketByDay, computeStreak } from "@/lib/spark/stats";
import { isTest } from "@/lib/spark/study-plan";
import type { SparkLearningSession } from "@/modules/spark/types";

type Client = Awaited<
  ReturnType<typeof import("@/lib/supabase/server").getSupabaseServerClient>
>;

const HEATMAP_DAYS = 84;

export interface StudyRhythm {
  streak: number;
  /** Los últimos 7 días; el último es hoy. */
  week: { date: string; count: number }[];
  weekSessions: number;
  weekMinutes: number;
  /** Las últimas 12 semanas. */
  heatmap: { date: string; count: number }[];
  /** Sesiones terminadas en esas 12 semanas, la más nueva primero. */
  completed: SparkLearningSession[];
}

export async function getStudyRhythm(
  db: Client,
  userId: string,
  timeZone?: string,
  now: Date = new Date(),
): Promise<StudyRhythm> {
  const completed = await getCompletedSessionsLast(db, userId, HEATMAP_DAYS);
  const heatmap = bucketByDay(completed, HEATMAP_DAYS, now, timeZone);
  const week = heatmap.slice(-7);
  const weekSessions = week.reduce((sum, day) => sum + day.count, 0);

  // Vienen de la más nueva a la más vieja: las de la semana son las primeras.
  const recent = completed.slice(0, weekSessions);
  const times = await getTurnTimes(
    db,
    recent.map((s) => s.id),
  );
  const weekMinutes = recent.reduce(
    (sum, s) =>
      sum +
      activeMinutes([s.started_at, ...(times.get(s.id) ?? [])], isTest(s.engine) ? "test" : "session"),
    0,
  );

  return {
    streak: computeStreak(completed, now, timeZone),
    week,
    weekSessions,
    weekMinutes,
    heatmap,
    completed,
  };
}
