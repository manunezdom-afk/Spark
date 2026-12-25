// Reúne lo que muestra la pantalla de resultado de una sesión o una prueba.

import {
  getAllMastery,
  getCompletedSessionsLast,
  getErrorPatterns,
  getFlashcardsBySession,
  getSessionTurns,
  getTopicsByIds,
} from "@/lib/spark/queries";
import { getSessionTopics } from "@/lib/spark/session-topics";
import { activeMinutes, computeStreak } from "@/lib/spark/stats";
import {
  cardsStep,
  chooseMethods,
  isTest,
  methodsFor,
  methodStep,
  topicLevel,
  trainStep,
  type StudyStep,
} from "@/lib/spark/study-plan";
import { dayKey } from "@/lib/time/days";
import type {
  DetectedError,
  ScorePayload,
  SparkLearningSession,
  SparkSessionTurn,
  TopicInfo,
  TestResultPayload,
} from "@/modules/spark/types";

type Client = Awaited<
  ReturnType<typeof import("@/lib/supabase/server").getSupabaseServerClient>
>;

export interface MasteryRow {
  title: string;
  /** null = primera vez que entrenaba el tema. */
  before: number | null;
  after: number;
}

export interface SessionResult {
  turns: SparkSessionTurn[];
  topics: TopicInfo[];
  /** Falta solo si una sesión antigua no guardó el detalle. */
  payload: ScorePayload | TestResultPayload | null;
  minutes: number;
  /** Días seguidos; 0 si la sesión no es de hoy. */
  streak: number;
  mastery: MasteryRow[];
  errors: DetectedError[];
  /** Hasta dos ideas para seguir, la mejor primero. */
  next: StudyStep[];
}

export async function getSessionResult(
  db: Client,
  session: SparkLearningSession,
  { timeZone, withoutNova = false, now = new Date() }: {
    timeZone?: string;
    /** Nova no puede contestar: no se propone nada que la necesite. */
    withoutNova?: boolean;
    now?: Date;
  } = {},
): Promise<SessionResult> {
  const userId = session.user_id;
  const [turns, topics, cards, mastery, openErrors, recent] = await Promise.all([
    getSessionTurns(db, session.id),
    // Una prueba es de todos los apuntes; las demás, de la parte que tocaba.
    isTest(session.engine) ? getTopicsByIds(db, session.topic_ids) : getSessionTopics(db, session),
    getFlashcardsBySession(db, session.id),
    getAllMastery(db, userId),
    getErrorPatterns(db, userId, session.topic_ids, 100),
    getCompletedSessionsLast(db, userId, 84),
  ]);

  const payload = readResult(turns);
  const isToday =
    session.ended_at !== null &&
    dayKey(new Date(session.ended_at), timeZone) === dayKey(now, timeZone);
  const pending = cards.filter((c) => new Date(c.next_review_at) <= now);

  // Se sigue por el tema más flojo de la sesión.
  const levels = topics
    .map((topic) => ({
      topic,
      level: {
        ...topicLevel(topic.id, { mastery, errors: openErrors, completed: recent }),
        lastEngine: session.engine,
      },
    }))
    .sort((a, b) => a.level.score - b.level.score);
  const weakest = levels[0];

  const next: StudyStep[] = [];
  if (pending.length) {
    const fresh = pending.every((c) => !c.last_reviewed_at);
    next.push(cardsStep(pending.length, { why: fresh ? "fresh" : "missed" }));
  }
  if (weakest && !withoutNova) {
    next.push(...chooseMethods(weakest.level).map((choice) => trainStep(weakest.topic, choice)));
  } else if (weakest) {
    const { topic } = weakest;
    next.push(...methodsFor({ ...weakest, due: false }, true).map((choice) => methodStep(topic, choice)));
  }

  return {
    turns,
    topics,
    payload,
    minutes: activeMinutes(
      [session.started_at, ...turns.map((t) => t.created_at)],
      isTest(session.engine) ? "test" : "session",
    ),
    streak: isToday ? computeStreak(recent, now, timeZone) : 0,
    mastery: (payload?.mastery ?? []).flatMap(({ topic_id, before, after }) => {
      const topic = topics.find((t) => t.id === topic_id);
      return topic ? [{ title: topic.title, before, after }] : [];
    }),
    errors: payload?.errors ?? [],
    next: next.slice(0, 2),
  };
}

function readResult(turns: SparkSessionTurn[]): ScorePayload | TestResultPayload | null {
  for (const { payload } of [...turns].reverse()) {
    if (payload?.type === "score" || payload?.type === "test_result") return payload;
  }
  return null;
}
