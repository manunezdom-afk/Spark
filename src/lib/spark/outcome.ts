// Lo que deja una sesión o una prueba al terminar: la sesión cerrada, el
// resultado en su historial, el dominio actualizado, los errores registrados
// y las tarjetas para repasar. Lo usan /api/sessions/[id]/complete y
// /api/tests/submit.

import { findSameQuestion, findSimilarError } from "@/lib/spark/error-matching";
import { masteryAfter } from "@/lib/spark/mastery";
import {
  appendTurn,
  completeSession,
  getNextTurnIndex,
  insertFlashcards,
  recordErrorPatterns,
  setErrorPatternResolved,
  upsertMasteryState,
} from "@/lib/spark/queries";
import { isTest } from "@/lib/spark/study-plan";
import { scoreToQuality, sm2 } from "@/modules/spark/scheduler/sm2";
import type {
  DetectedCard,
  DetectedError,
  MasteryChange,
  ScorePayload,
  SparkLearningSession,
  SparkMasteryState,
  SparkTopic,
  TestResultPayload,
} from "@/modules/spark/types";

type Client = Awaited<
  ReturnType<typeof import("@/lib/supabase/server").getSupabaseServerClient>
>;

export interface LearningOutcome {
  session: SparkLearningSession;
  topics: SparkTopic[];
  mastery: SparkMasteryState[];
  /** El resultado tal como se verá después: nota, comentario y detalle. */
  result: ScorePayload | TestResultPayload;
  errors: DetectedError[];
  cards: DetectedCard[];
  /** Errores guardados que el usuario demostró haber superado. */
  overcomeIds?: string[];
}

/** Id del tema con ese título; si no coincide ninguno, el primero. */
export function resolveTopicId(title: string | null, topics: SparkTopic[]): string | null {
  const wanted = title?.trim().toLowerCase();
  const match = wanted
    ? topics.find((t) => t.title.trim().toLowerCase() === wanted)
    : undefined;
  return (match ?? topics[0])?.id ?? null;
}

/** Cómo queda el dominio de cada tema con esta nota. */
export function masteryChanges(
  topics: SparkTopic[],
  mastery: SparkMasteryState[],
  score: number,
): MasteryChange[] {
  return topics.map((topic) => {
    const previous = mastery.find((m) => m.topic_id === topic.id);
    const sessions = previous?.total_sessions ?? 0;
    const current = previous?.mastery_score ?? 0;
    return {
      topic_id: topic.id,
      before: sessions > 0 ? current : null,
      after: masteryAfter({ score: current, sessions }, score),
    };
  });
}

/**
 * Cierra la sesión y guarda lo aprendido. Devuelve false si ya estaba
 * cerrada: cerrar primero hace que un reintento o un doble toque no sume dos
 * veces la misma sesión.
 */
export async function saveLearningOutcome(
  db: Client,
  userId: string,
  outcome: LearningOutcome,
): Promise<boolean> {
  const { session, topics, mastery, errors, cards } = outcome;
  const { score, feedback } = outcome.result;
  if (!(await completeSession(db, session.id, score, feedback))) return false;

  const changes = masteryChanges(topics, mastery, score);
  const now = new Date().toISOString();
  const errorRows = errors.map((e) => ({
    topic_id: resolveTopicId(e.topic, topics),
    error_type: e.type,
    description: e.description,
    example: e.example,
  }));
  const cardRows = cards.map((c) => ({
    topic_id: resolveTopicId(c.topic, topics),
    session_id: session.id,
    front: c.front,
    back: c.back,
    hint: c.hint,
  }));

  // Un tema pudo borrarse a mitad de la sesión: solo cuentan los que existen.
  const updates = changes.map(async ({ topic_id, after }) => {
    const previous = mastery.find((m) => m.topic_id === topic_id);
    const next = sm2({
      ease_factor: previous?.ease_factor ?? 2.5,
      interval_days: previous?.interval_days ?? 1,
      repetitions: previous?.repetitions ?? 0,
      quality: scoreToQuality(score),
    });
    await upsertMasteryState(db, {
      user_id: userId,
      topic_id,
      mastery_score: after,
      ease_factor: next.ease_factor,
      interval_days: next.interval_days,
      repetitions: next.repetitions,
      last_reviewed_at: now,
      next_review_at: next.next_review_at.toISOString(),
      total_errors:
        (previous?.total_errors ?? 0) + errorRows.filter((e) => e.topic_id === topic_id).length,
      total_sessions: (previous?.total_sessions ?? 0) + 1,
    });
  });

  const saveResult = async () =>
    appendTurn(db, {
      session_id: session.id,
      role: "assistant",
      content: feedback || `Resultado: ${score}/100`,
      payload: { ...outcome.result, errors, mastery: changes },
      turn_index: await getNextTurnIndex(db, session.id),
    });

  // Primero se marcan los superados y luego los nuevos: si uno reaparece en
  // la misma sesión, queda abierto.
  const saveErrors = async () => {
    for (const id of outcome.overcomeIds ?? []) {
      await setErrorPatternResolved(db, userId, id, true);
    }
    await recordErrorPatterns(
      db,
      userId,
      errorRows,
      isTest(session.engine) ? findSameQuestion : findSimilarError,
    );
  };

  // Cada parte se guarda por separado: si una falla, no arrastra al resto.
  const results = await Promise.allSettled([
    saveResult(),
    ...updates,
    saveErrors(),
    insertFlashcards(db, userId, cardRows, { missedIn: session.id }),
  ]);
  for (const part of results) {
    if (part.status === "rejected") {
      console.error("[outcome] no se pudo guardar una parte del resultado", {
        sessionId: session.id,
        reason: part.reason,
      });
    }
  }
  return true;
}
