// El dominio de un tema en el tiempo: cómo llegó a donde está, cuánto subió y
// qué le falta para el próximo escalón. Lógica pura.

import type { TopicLevel, TopicOption } from "@/lib/spark/study-plan";
import { STAGES, topicStage, type StageName } from "@/lib/spark/topic-status";
import type { LearningEngine, SparkLearningSession } from "@/modules/spark/types";

type Level = Pick<TopicLevel, "score" | "sessions">;

/** El dominio es el promedio de las notas de las sesiones de un tema. */
export function masteryAfter({ score, sessions }: Level, grade: number): number {
  return Math.round((score * sessions + grade) / (sessions + 1));
}

export function isFirm(level: Level): boolean {
  const stage = topicStage(level);
  return stage === "Firme" || stage === "Dominado";
}

// ── Historia ─────────────────────────────────────────────────

export interface MasteryPoint {
  /** La sesión que lo movió. */
  id: string;
  at: string;
  engine: LearningEngine;
  /** Nota de esa sesión. */
  grade: number;
  /** Dominio después de ella. */
  score: number;
}

export interface MasteryHistory {
  /** Dominio antes de la primera sesión conocida; null si fue la primera de todas. */
  before: number | null;
  points: MasteryPoint[];
}

/**
 * Rehace el dominio de un tema sesión por sesión. Las que ya no están (más
 * viejas que las que se consultan, o borradas) entran como su promedio.
 */
export function masteryHistory(
  topicId: string,
  level: Level,
  completed: SparkLearningSession[],
): MasteryHistory {
  const own = completed
    .flatMap(({ id, engine, score, ended_at, topic_ids }) =>
      topic_ids.includes(topicId) && score !== null && ended_at !== null
        ? [{ id, engine, at: ended_at, grade: score }]
        : [],
    )
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

  const missing = Math.max(0, level.sessions - own.length);
  const known = own.reduce((sum, s) => sum + s.grade, 0);
  const before = missing
    ? Math.min(100, Math.max(0, (level.score * level.sessions - known) / missing))
    : null;

  let count = missing;
  let sum = (before ?? 0) * missing;
  return {
    before: before === null ? null : Math.round(before),
    points: own.map((session, i) => {
      count += 1;
      sum += session.grade;
      // La última es el dominio guardado: el redondeo de cada paso no se nota.
      const score = i === own.length - 1 ? level.score : Math.round(sum / count);
      return { ...session, score };
    }),
  };
}

/** El dominio que tenía en esa fecha; null si todavía no se entrenaba. */
export function scoreAt({ before, points }: MasteryHistory, date: Date): number | null {
  return points.findLast((p) => Date.parse(p.at) <= date.getTime())?.score ?? before;
}

// ── Resumen ──────────────────────────────────────────────────

export interface Rise {
  topicId: string;
  title: string;
  /** Dominio al empezar el período y después de cada sesión. */
  scores: number[];
}

export interface Climb {
  option: TopicOption;
  to: StageName;
  /** Puntos que le faltan. */
  missing: number;
  /** Nota con la que sube en la próxima sesión; más de 100 si no basta con una. */
  grade: number;
}

export interface Progress {
  /** Promedio de los temas entrenados. */
  average: number;
  firm: number;
  /** Cuántos ya estaban firmes al empezar el período. */
  firmBefore: number;
  /** Los que más subieron en el período. */
  rises: Rise[];
  /** El que está más cerca de subir; null si ya están todos arriba. */
  climb: Climb | null;
}

const MAX_RISES = 3;

/** Cómo van los temas y cuánto cambiaron desde `since`. */
export function readProgress(
  options: TopicOption[],
  completed: SparkLearningSession[],
  since: Date,
): Progress {
  const trained = options.filter((o) => o.level.sessions > 0);
  const past = trained.map((option) => {
    const history = masteryHistory(option.topic.id, option.level, completed);
    const start = scoreAt(history, since);
    const later = history.points.filter((p) => Date.parse(p.at) > since.getTime());
    return { option, start, scores: [...(start === null ? [] : [start]), ...later.map((p) => p.score)] };
  });

  return {
    average: trained.length
      ? Math.round(trained.reduce((sum, o) => sum + o.level.score, 0) / trained.length)
      : 0,
    firm: trained.filter((o) => isFirm(o.level)).length,
    firmBefore: past.filter(({ start }) => start !== null && isFirm({ score: start, sessions: 1 })).length,
    rises: past
      .map(({ option, scores }) => ({ topicId: option.topic.id, title: option.topic.title, scores }))
      .filter((rise) => gain(rise) > 0)
      .sort((a, b) => gain(b) - gain(a))
      .slice(0, MAX_RISES),
    climb: nextClimb(trained),
  };
}

export const gain = ({ scores }: Pick<Rise, "scores">): number =>
  scores.length > 1 ? scores[scores.length - 1] - scores[0] : 0;

/** El tema al que menos le cuesta llegar al próximo escalón. */
export function nextClimb(options: TopicOption[]): Climb | null {
  const climbs = options.flatMap((option): Climb[] => {
    const { score, sessions } = option.level;
    if (!sessions) return [];
    for (const { name, from } of STAGES) {
      if (from === null || from <= score) continue;
      // Basta con que el promedio redondee al corte.
      const grade = Math.ceil((from - 0.5) * (sessions + 1) - score * sessions);
      return [{ option, to: name, missing: from - score, grade }];
    }
    return [];
  });
  const effort = ({ option, grade }: Climb) => grade - option.level.score;
  return climbs.sort((a, b) => effort(a) - effort(b))[0] ?? null;
}
