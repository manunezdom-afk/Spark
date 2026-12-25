import type {
  SparkErrorPattern,
  SparkLearningSession,
  SparkMasteryState,
  SparkSessionTurn,
  SparkTopic,
  TurnPayload,
} from "@/modules/spark/types";

/** Arma los turnos de una sesión: ["assistant", texto, payload] o ["user", texto]. */
export function turns(
  ...items: ["assistant" | "user", string, TurnPayload?][]
): SparkSessionTurn[] {
  return items.map(([role, content, payload], i) => ({
    id: `turn_${i}`,
    session_id: "session",
    role,
    content,
    payload: payload ?? null,
    turn_index: i,
    created_at: "2026-12-24T12:00:00.000Z",
  }));
}

const WHEN = "2026-12-20T12:00:00.000Z";

export function topic(id: string, patch: Partial<SparkTopic> = {}): SparkTopic {
  return {
    id,
    user_id: "user",
    title: `Tema ${id}`,
    summary: null,
    has_notes: Boolean(patch.summary),
    source_note_ids: [],
    tags: [],
    category: null,
    is_archived: false,
    is_demo: false,
    kairos_subject_id: null,
    kairos_color: null,
    created_at: WHEN,
    updated_at: WHEN,
    ...patch,
  };
}

export function mastery(topicId: string, patch: Partial<SparkMasteryState> = {}): SparkMasteryState {
  return {
    id: `mastery_${topicId}`,
    user_id: "user",
    topic_id: topicId,
    mastery_score: 50,
    ease_factor: 2.5,
    interval_days: 6,
    repetitions: 1,
    last_reviewed_at: WHEN,
    next_review_at: "2027-01-10T12:00:00.000Z",
    total_errors: 0,
    total_sessions: 1,
    created_at: WHEN,
    updated_at: WHEN,
    ...patch,
  };
}

export function session(id: string, patch: Partial<SparkLearningSession> = {}): SparkLearningSession {
  return {
    id,
    user_id: "user",
    topic_ids: [],
    selected_note_ids: [],
    engine: "socratic",
    status: "completed",
    persona: null,
    scenario: null,
    objective: null,
    intensity: null,
    score: 60,
    feedback: null,
    errors_found: [],
    nearest_deadline: null,
    days_to_deadline: null,
    started_at: WHEN,
    ended_at: WHEN,
    created_at: WHEN,
    ...patch,
  };
}

export function errorPattern(id: string, topicId: string): SparkErrorPattern {
  return {
    id,
    user_id: "user",
    topic_id: topicId,
    error_type: "conceptual",
    description: "Confunde la causa con el efecto",
    example: null,
    frequency: 1,
    last_seen_at: WHEN,
    is_resolved: false,
    created_at: WHEN,
    updated_at: WHEN,
  };
}
