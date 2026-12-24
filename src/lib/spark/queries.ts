// Todas las queries de Spark en un solo lugar.
// Reciben el cliente de Supabase como argumento para ser agnósticas
// al contexto (server component, route handler, test).

import type {
  SparkUserContext,
  SparkTopic,
  SparkMasteryState,
  SparkLearningSession,
  SparkSessionTurn,
  SparkErrorPattern,
} from '@/modules/spark/types';

import { findSimilarError } from '@/lib/spark/error-matching';
import { daysUntil } from '@/lib/time/days';

type Client = Awaited<ReturnType<typeof import('@/lib/supabase/server').getSupabaseServerClient>>;

// ── User Context ─────────────────────────────────────────────

export async function getUserContext(
  db: Client,
  userId: string
): Promise<SparkUserContext | null> {
  const { data } = await db
    .from('spark_user_context')
    .select('*')
    .eq('user_id', userId)
    .single();
  return data as SparkUserContext | null;
}

export async function upsertUserContext(
  db: Client,
  userId: string,
  patch: Partial<Omit<SparkUserContext, 'id' | 'user_id' | 'created_at' | 'updated_at'>>
): Promise<SparkUserContext> {
  const { data, error } = await db
    .from('spark_user_context')
    .upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as SparkUserContext;
}

// ── Topics ───────────────────────────────────────────────────

export async function getTopics(
  db: Client,
  userId: string
): Promise<SparkTopic[]> {
  const { data } = await db
    .from('spark_topics')
    .select('*')
    .eq('user_id', userId)
    .eq('is_archived', false)
    .order('updated_at', { ascending: false });
  return (data ?? []) as SparkTopic[];
}

export async function getTopicsByIds(
  db: Client,
  topicIds: string[]
): Promise<SparkTopic[]> {
  if (!topicIds.length) return [];
  const { data } = await db
    .from('spark_topics')
    .select('*')
    .in('id', topicIds);
  return (data ?? []) as SparkTopic[];
}

export async function getTopic(
  db: Client,
  topicId: string
): Promise<SparkTopic | null> {
  const { data } = await db
    .from('spark_topics')
    .select('*')
    .eq('id', topicId)
    .single();
  return data as SparkTopic | null;
}

export async function createTopic(
  db: Client,
  userId: string,
  input: {
    title: string;
    summary?: string | null;
    category?: string | null;
    tags?: string[];
    source_note_ids?: string[];
    kairos_subject_id?: string | null;
    kairos_color?: string | null;
  }
): Promise<SparkTopic> {
  const { data, error } = await db
    .from('spark_topics')
    .insert({
      user_id: userId,
      title: input.title,
      summary: input.summary ?? null,
      category: input.category ?? null,
      tags: input.tags ?? [],
      source_note_ids: input.source_note_ids ?? [],
      kairos_subject_id: input.kairos_subject_id ?? null,
      kairos_color: input.kairos_color ?? null,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as SparkTopic;
}

export async function updateTopic(
  db: Client,
  topicId: string,
  patch: Partial<Pick<SparkTopic, 'title' | 'summary' | 'category' | 'tags' | 'is_archived'>>
): Promise<SparkTopic> {
  const { data, error } = await db
    .from('spark_topics')
    .update(patch)
    .eq('id', topicId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as SparkTopic;
}

export async function deleteTopic(db: Client, topicId: string): Promise<void> {
  const { error } = await db.from('spark_topics').delete().eq('id', topicId);
  if (error) throw new Error(error.message);
}

// ── Mastery States ───────────────────────────────────────────

export async function getMasteryStates(
  db: Client,
  userId: string,
  topicIds: string[]
): Promise<SparkMasteryState[]> {
  if (!topicIds.length) return [];
  const { data } = await db
    .from('spark_mastery_states')
    .select('*')
    .eq('user_id', userId)
    .in('topic_id', topicIds);
  return (data ?? []) as SparkMasteryState[];
}

export async function upsertMasteryState(
  db: Client,
  state: Omit<SparkMasteryState, 'id' | 'created_at' | 'updated_at'>
): Promise<SparkMasteryState> {
  const { data, error } = await db
    .from('spark_mastery_states')
    .upsert(state, { onConflict: 'user_id,topic_id' })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as SparkMasteryState;
}

// ── Sessions ─────────────────────────────────────────────────

/**
 * Postgres / PostgREST surfaces "column not found" both as PGRST204
 * (PostgREST schema cache) and 42703 (Postgres native). We use that
 * to fall back gracefully when a migration hasn't been applied yet.
 */
function isMissingColumnError(err: { message?: string; code?: string } | null): boolean {
  if (!err) return false;
  if (err.code === 'PGRST204' || err.code === '42703') return true;
  return /could not find the .* column|column .* does not exist/i.test(err.message ?? '');
}

/** El método existe en la app, pero la base de datos todavía no lo acepta. */
export class EngineNotEnabledError extends Error {
  constructor() {
    super('Este método todavía no está activado. Elige otro mientras tanto.');
  }
}

export async function createSession(
  db: Client,
  session: Omit<SparkLearningSession, 'id' | 'created_at' | 'started_at' | 'ended_at'>
): Promise<SparkLearningSession> {
  // Newer columns (selected_note_ids, objective, intensity) live behind
  // their own migrations. If the deploy hasn't run them yet, we don't
  // want the whole flow to die — drop the offending column and retry.
  const optionalColumns = ['objective', 'intensity', 'selected_note_ids'] as const;
  type Row = Record<string, unknown>;
  const row: Row = { ...session } as Row;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const { data, error } = await db
      .from('spark_learning_sessions')
      .insert(row)
      .select()
      .single();
    if (!error) return data as SparkLearningSession;
    // 23514: la base de datos aún no acepta este método (falta una migración).
    if (error.code === '23514') throw new EngineNotEnabledError();
    if (!isMissingColumnError(error)) throw new Error(error.message);
    // Find which optional column the server complained about and drop it.
    const message = (error.message ?? '').toLowerCase();
    const offending = optionalColumns.find((col) => message.includes(col));
    if (!offending || !(offending in row)) throw new Error(error.message);
    delete row[offending];
  }
  throw new Error('No se pudo crear la sesión: faltan columnas en spark_learning_sessions.');
}

export async function getSession(
  db: Client,
  sessionId: string
): Promise<SparkLearningSession | null> {
  const { data } = await db
    .from('spark_learning_sessions')
    .select('*')
    .eq('id', sessionId)
    .single();
  return data as SparkLearningSession | null;
}

export async function getSessions(
  db: Client,
  userId: string,
  status?: 'active' | 'completed' | 'abandoned'
): Promise<SparkLearningSession[]> {
  let query = db
    .from('spark_learning_sessions')
    .select('*')
    .eq('user_id', userId)
    .order('started_at', { ascending: false });
  if (status) query = query.eq('status', status);
  const { data } = await query;
  return (data ?? []) as SparkLearningSession[];
}

export async function completeSession(
  db: Client,
  sessionId: string,
  score: number,
  feedback: string
): Promise<void> {
  const { error } = await db
    .from('spark_learning_sessions')
    .update({
      status: 'completed',
      score,
      feedback,
      ended_at: new Date().toISOString(),
    })
    .eq('id', sessionId);
  if (error) throw new Error(error.message);
}

export async function deleteSession(
  db: Client,
  userId: string,
  sessionId: string
): Promise<void> {
  // RLS protege contra cross-user delete; el filtro user_id es defensa en
  // profundidad. Los turns y flashcards asociados borran en cascada vía FK.
  const { error } = await db
    .from('spark_learning_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

/** Borra las sesiones del usuario. Con `status`, solo las de ese estado. */
export async function deleteSessions(
  db: Client,
  userId: string,
  status?: SparkLearningSession['status']
): Promise<number> {
  let query = db
    .from('spark_learning_sessions')
    .delete({ count: 'exact' })
    .eq('user_id', userId);
  if (status) query = query.eq('status', status);
  const { error, count } = await query;
  if (error) throw new Error(error.message);
  return count ?? 0;
}

// ── Session Turns ────────────────────────────────────────────

export async function getSessionTurns(
  db: Client,
  sessionId: string
): Promise<SparkSessionTurn[]> {
  const { data } = await db
    .from('spark_session_turns')
    .select('*')
    .eq('session_id', sessionId)
    .order('turn_index', { ascending: true });
  return (data ?? []) as SparkSessionTurn[];
}

export async function appendTurn(
  db: Client,
  turn: Omit<SparkSessionTurn, 'id' | 'created_at'>
): Promise<SparkSessionTurn> {
  const { data, error } = await db
    .from('spark_session_turns')
    .insert(turn)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as SparkSessionTurn;
}

// Returns the turn_index the next inserted turn should use, computed
// from the current MAX in the DB rather than a snapshot taken at the
// start of the request. Routes that hold a long-running stream (Anthropic
// can take 10–30s) should call this RIGHT BEFORE each appendTurn to
// avoid colliding with concurrent inserts.
export async function getNextTurnIndex(
  db: Client,
  sessionId: string,
): Promise<number> {
  const { data } = await db
    .from('spark_session_turns')
    .select('turn_index')
    .eq('session_id', sessionId)
    .order('turn_index', { ascending: false })
    .limit(1)
    .maybeSingle();
  const max = (data as { turn_index: number } | null)?.turn_index ?? -1;
  return max + 1;
}

// ── Error Patterns ───────────────────────────────────────────

export async function getErrorPatterns(
  db: Client,
  userId: string,
  topicIds?: string[]
): Promise<SparkErrorPattern[]> {
  let query = db
    .from('spark_error_patterns')
    .select('*')
    .eq('user_id', userId)
    .eq('is_resolved', false)
    .order('frequency', { ascending: false })
    .limit(10);
  if (topicIds?.length) query = query.in('topic_id', topicIds);
  const { data } = await query;
  return (data ?? []) as SparkErrorPattern[];
}

/**
 * Guarda los huecos detectados en una sesión o prueba. Si el usuario ya
 * tenía uno parecido en el mismo tema, sube su frecuencia (y lo reabre si
 * estaba superado) en vez de duplicarlo.
 */
export async function recordErrorPatterns(
  db: Client,
  userId: string,
  errors: {
    topic_id: string | null;
    error_type: SparkErrorPattern['error_type'];
    description: string;
    example: string | null;
  }[]
): Promise<void> {
  if (!errors.length) return;
  const { data } = await db
    .from('spark_error_patterns')
    .select('*')
    .eq('user_id', userId);
  const known = (data ?? []) as SparkErrorPattern[];
  const now = new Date().toISOString();

  for (const item of errors) {
    const match = findSimilarError(
      item.description,
      known.filter((k) => k.topic_id === item.topic_id)
    );
    const { error } = match
      ? await db
          .from('spark_error_patterns')
          .update({
            frequency: match.frequency + 1,
            last_seen_at: now,
            is_resolved: false,
            example: item.example ?? match.example,
          })
          .eq('id', match.id)
      : await db
          .from('spark_error_patterns')
          .insert({ user_id: userId, ...item, frequency: 1, last_seen_at: now });
    if (error) throw new Error(error.message);
  }
}

export async function setErrorPatternResolved(
  db: Client,
  userId: string,
  errorId: string,
  resolved: boolean
): Promise<boolean> {
  const { data, error } = await db
    .from('spark_error_patterns')
    .update({ is_resolved: resolved })
    .eq('id', errorId)
    .eq('user_id', userId)
    .select('id');
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

export async function getResolvedErrorPatterns(
  db: Client,
  userId: string,
  limit = 6
): Promise<SparkErrorPattern[]> {
  const { data } = await db
    .from('spark_error_patterns')
    .select('*')
    .eq('user_id', userId)
    .eq('is_resolved', true)
    .order('updated_at', { ascending: false })
    .limit(limit);
  return (data ?? []) as SparkErrorPattern[];
}

// ── Calendar (cross-schema read from Focus) ──────────────────

/** Días de calendario hasta la próxima fecha crítica: 0 es hoy, null es ninguna. */
export async function getDaysToNearestDeadline(
  db: Client,
  userId: string,
  timeZone?: string
): Promise<number | null> {
  const { data } = await db
    .from('focus_calendar_events')
    .select('start_at')
    .eq('user_id', userId)
    .eq('is_critical', true)
    .gte('start_at', new Date().toISOString())
    .order('start_at', { ascending: true })
    .limit(1);

  if (!data?.length) return null;
  return daysUntil(new Date(data[0].start_at), new Date(), timeZone);
}

// ── Flashcards ───────────────────────────────────────────────

export async function getDueFlashcards(
  db: Client,
  userId: string
): Promise<import('@/modules/spark/types').SparkFlashcard[]> {
  const { data } = await db
    .from('spark_flashcards')
    .select('*')
    .eq('user_id', userId)
    .eq('is_archived', false)
    .lte('next_review_at', new Date().toISOString())
    .order('next_review_at', { ascending: true });
  return (data ?? []) as import('@/modules/spark/types').SparkFlashcard[];
}

export async function getFlashcard(
  db: Client,
  cardId: string
): Promise<import('@/modules/spark/types').SparkFlashcard | null> {
  const { data } = await db
    .from('spark_flashcards')
    .select('*')
    .eq('id', cardId)
    .single();
  return data as import('@/modules/spark/types').SparkFlashcard | null;
}

/** Guarda tarjetas nuevas y devuelve cuántas quedaron (omite las repetidas). */
export async function insertFlashcards(
  db: Client,
  userId: string,
  incoming: { topic_id: string | null; session_id: string | null; front: string; back: string; hint?: string | null }[]
): Promise<number> {
  if (!incoming.length) return 0;
  const { data: existing } = await db
    .from('spark_flashcards')
    .select('front')
    .eq('user_id', userId);
  const seen = new Set(
    ((existing ?? []) as { front: string }[]).map((c) => c.front.trim().toLowerCase())
  );
  const cards = incoming.filter((c) => {
    const key = c.front.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (!cards.length) return 0;
  const rows = cards.map((c) => ({
    user_id: userId,
    topic_id: c.topic_id,
    session_id: c.session_id,
    front: c.front,
    back: c.back,
    hint: c.hint ?? null,
  }));
  const { error } = await db.from('spark_flashcards').insert(rows);
  if (error) throw new Error(error.message);
  return rows.length;
}

export async function updateFlashcardReview(
  db: Client,
  cardId: string,
  patch: {
    ease_factor: number;
    interval_days: number;
    repetitions: number;
    next_review_at: string;
    mastery_score: number;
  }
): Promise<void> {
  const { error } = await db
    .from('spark_flashcards')
    .update({ ...patch, last_reviewed_at: new Date().toISOString() })
    .eq('id', cardId);
  if (error) throw new Error(error.message);
}

// ── Mastery queries (counts + lists) ─────────────────────────

export async function getAllMastery(
  db: Client,
  userId: string
): Promise<SparkMasteryState[]> {
  const { data } = await db
    .from('spark_mastery_states')
    .select('*')
    .eq('user_id', userId)
    .order('mastery_score', { ascending: true });
  return (data ?? []) as SparkMasteryState[];
}

export async function getDueMasteryCount(
  db: Client,
  userId: string
): Promise<number> {
  const { count } = await db
    .from('spark_mastery_states')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .lte('next_review_at', new Date().toISOString());
  return count ?? 0;
}

export async function getDueFlashcardsCount(
  db: Client,
  userId: string
): Promise<number> {
  const { count } = await db
    .from('spark_flashcards')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_archived', false)
    .lte('next_review_at', new Date().toISOString());
  return count ?? 0;
}

// ── Session debrief helpers (Pilar A: post-session summary) ──

/**
 * Para una sesión completed, devuelve el delta de mastery por topic
 * derivado matemáticamente desde el estado actual (sin necesidad de
 * persistir el "before"). Funciona porque mastery_score es un
 * promedio aritmético: prev = (current * total - score) / (total - 1).
 */
export async function getMasteryDeltasForSession(
  db: Client,
  userId: string,
  session: SparkLearningSession
): Promise<{ topic_id: string; before: number; after: number; delta: number }[]> {
  if (session.status !== 'completed' || session.score === null) return [];
  const states = await getMasteryStates(db, userId, session.topic_ids);
  const score = session.score;
  return session.topic_ids.map((topicId) => {
    const state = states.find((s) => s.topic_id === topicId);
    if (!state) return { topic_id: topicId, before: 0, after: 0, delta: 0 };
    const total = state.total_sessions;
    const after = state.mastery_score;
    let before: number;
    if (total <= 1) {
      before = 0;
    } else {
      const raw = (after * total - score) / (total - 1);
      before = Math.max(0, Math.min(100, Math.round(raw)));
    }
    return { topic_id: topicId, before, after, delta: after - before };
  });
}

export async function getFlashcardsBySession(
  db: Client,
  sessionId: string
): Promise<import('@/modules/spark/types').SparkFlashcard[]> {
  const { data } = await db
    .from('spark_flashcards')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true });
  return (data ?? []) as import('@/modules/spark/types').SparkFlashcard[];
}

export async function getNewErrorPatternsSince(
  db: Client,
  userId: string,
  since: string,
  topicIds?: string[]
): Promise<SparkErrorPattern[]> {
  let query = db
    .from('spark_error_patterns')
    .select('*')
    .eq('user_id', userId)
    .gte('last_seen_at', since)
    .order('last_seen_at', { ascending: false });
  if (topicIds?.length) query = query.in('topic_id', topicIds);
  const { data } = await query;
  return (data ?? []) as SparkErrorPattern[];
}

// ── Stats / racha (Pilar B: weekly overview + heatmap) ───────

/**
 * Sesiones completadas en los últimos N días — base para racha,
 * heatmap, y "esta semana". Filtra por ended_at para excluir
 * abandonadas en cascada.
 */
export async function getCompletedSessionsLast(
  db: Client,
  userId: string,
  days: number
): Promise<SparkLearningSession[]> {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { data } = await db
    .from('spark_learning_sessions')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'completed')
    .gte('ended_at', cutoff)
    .order('ended_at', { ascending: false });
  return (data ?? []) as SparkLearningSession[];
}

/**
 * Total de turns por sesión — usado para estimar tiempo invertido
 * (~1.5 min por turn). Devuelve mapa session_id → count.
 */
export async function getTurnCountsByCompletedSessions(
  db: Client,
  sessionIds: string[]
): Promise<Map<string, number>> {
  if (!sessionIds.length) return new Map();
  const { data } = await db
    .from('spark_session_turns')
    .select('session_id')
    .in('session_id', sessionIds);
  const counts = new Map<string, number>();
  for (const row of (data ?? []) as { session_id: string }[]) {
    counts.set(row.session_id, (counts.get(row.session_id) ?? 0) + 1);
  }
  return counts;
}

// ── Rate limit ───────────────────────────────────────────────

// Read-only check. Use before kicking off an AI call so a failed call
// doesn't burn the user's daily quota. Pair with `incrementRateLimit`
// after the call confirms success (first token received).
export async function checkRateLimit(
  db: Client,
  userId: string,
  limit = 100,
): Promise<{ allowed: boolean; current: number }> {
  const today = new Date().toISOString().slice(0, 10);
  const { data: existing } = await db
    .from('spark_rate_limits')
    .select('count')
    .eq('user_id', userId)
    .eq('day', today)
    .maybeSingle();
  const current = (existing as { count: number } | null)?.count ?? 0;
  return { allowed: current < limit, current };
}

export async function incrementRateLimit(
  db: Client,
  userId: string,
): Promise<{ current: number }> {
  const today = new Date().toISOString().slice(0, 10);
  const { data: existing } = await db
    .from('spark_rate_limits')
    .select('count')
    .eq('user_id', userId)
    .eq('day', today)
    .maybeSingle();
  const current = (existing as { count: number } | null)?.count ?? 0;
  const next = current + 1;
  await db
    .from('spark_rate_limits')
    .upsert(
      { user_id: userId, day: today, count: next },
      { onConflict: 'user_id,day' },
    );
  return { current: next };
}

// Legacy: kept for callers that haven't been migrated to the split
// check + increment pattern (nova/* and tests/*). New code should use
// checkRateLimit + incrementRateLimit so a failed AI call doesn't burn quota.
export async function checkAndIncrementRateLimit(
  db: Client,
  userId: string,
  limit = 100,
): Promise<{ allowed: boolean; current: number }> {
  const check = await checkRateLimit(db, userId, limit);
  if (!check.allowed) return check;
  const { current } = await incrementRateLimit(db, userId);
  return { allowed: true, current };
}
