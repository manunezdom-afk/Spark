// Lo que deja una sesión o una prueba al terminar: dominio actualizado,
// errores registrados, tarjetas para repasar y la sesión cerrada. Lo usan
// /api/sessions/[id]/complete y /api/tests/submit.

import {
  completeSession,
  insertFlashcards,
  recordErrorPatterns,
  setErrorPatternResolved,
  upsertMasteryState,
} from "@/lib/spark/queries";
import { scoreToQuality, sm2 } from "@/modules/spark/scheduler/sm2";
import type {
  DetectedCard,
  DetectedError,
  SparkLearningSession,
  SparkMasteryState,
  SparkTopic,
} from "@/modules/spark/types";

type Client = Awaited<
  ReturnType<typeof import("@/lib/supabase/server").getSupabaseServerClient>
>;

export interface LearningOutcome {
  session: SparkLearningSession;
  topics: SparkTopic[];
  mastery: SparkMasteryState[];
  /** Entero 0–100. */
  score: number;
  feedback: string;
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

export async function saveLearningOutcome(
  db: Client,
  userId: string,
  outcome: LearningOutcome,
): Promise<void> {
  const { session, topics, mastery, score, feedback, errors, cards } = outcome;
  const overcome = outcome.overcomeIds ?? [];
  const quality = scoreToQuality(score);
  const masteryByTopic = new Map(mastery.map((m) => [m.topic_id, m]));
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
  const updates = topics.map((topic) => async () => {
    const previous = masteryByTopic.get(topic.id);
    const next = sm2({
      ease_factor: previous?.ease_factor ?? 2.5,
      interval_days: previous?.interval_days ?? 1,
      repetitions: previous?.repetitions ?? 0,
      quality,
    });
    const sessions = previous?.total_sessions ?? 0;
    const newErrors = errorRows.filter((e) => e.topic_id === topic.id).length;
    await upsertMasteryState(db, {
      user_id: userId,
      topic_id: topic.id,
      mastery_score: Math.round(
        ((previous?.mastery_score ?? 0) * sessions + score) / (sessions + 1),
      ),
      ease_factor: next.ease_factor,
      interval_days: next.interval_days,
      repetitions: next.repetitions,
      last_reviewed_at: now,
      next_review_at: next.next_review_at.toISOString(),
      total_errors: (previous?.total_errors ?? 0) + newErrors,
      total_sessions: sessions + 1,
    });
  });

  // Cada parte se guarda por separado: si una falla, no arrastra al resto.
  const results = await Promise.allSettled([
    ...updates.map((run) => run()),
    // Primero se marcan los superados y luego los nuevos: si uno reaparece en
    // la misma sesión, queda abierto.
    (async () => {
      for (const id of overcome) await setErrorPatternResolved(db, userId, id, true);
      await recordErrorPatterns(db, userId, errorRows);
    })(),
    insertFlashcards(db, userId, cardRows),
  ]);
  for (const result of results) {
    if (result.status === "rejected") {
      console.error("[outcome] no se pudo guardar una parte del resultado", {
        sessionId: session.id,
        reason: result.reason,
      });
    }
  }

  await completeSession(db, session.id, score, feedback);
}
