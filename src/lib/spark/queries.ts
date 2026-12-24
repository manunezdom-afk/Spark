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

import type { ErrorMatcher } from '@/lib/spark/error-matching';
import { DAILY_AI_LIMIT } from '@/lib/spark/limits';
import { nearestDeadline, nextOwnDeadline, type Deadline } from '@/lib/spark/user-context';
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
    .maybeSingle();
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
  patch: Partial<
    Pick<
      SparkTopic,
      | 'title'
      | 'summary'
      | 'category'
      | 'tags'
      | 'is_archived'
      | 'source_note_ids'
      | 'kairos_subject_id'
      | 'kairos_color'
    >
  >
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

/**
 * Borra temas con todo lo suyo: dominio, tarjetas, errores y las sesiones que
 * solo trataban de ellos. El dominio cae en cascada; las tarjetas y los errores
 * no, y quedarían sueltos en el repaso.
 *
 * Una materia de Kairos volvería en la siguiente sincronización, así que se
 * vacía y queda oculta (ver kairos-sync).
 */
export async function deleteTopics(
  db: Client,
  userId: string,
  topics: Pick<SparkTopic, 'id' | 'kairos_subject_id'>[]
): Promise<void> {
  if (!topics.length) return;
  const ids = topics.map((t) => t.id);
  const own = topics.filter((t) => !t.kairos_subject_id).map((t) => t.id);
  const fromKairos = topics.filter((t) => t.kairos_subject_id).map((t) => t.id);

  const steps = [
    () => db.from('spark_flashcards').delete().eq('user_id', userId).in('topic_id', ids),
    () => db.from('spark_error_patterns').delete().eq('user_id', userId).in('topic_id', ids),
    () => db.from('spark_mastery_states').delete().eq('user_id', userId).in('topic_id', ids),
    () => db.from('spark_learning_sessions').delete().eq('user_id', userId).containedBy('topic_ids', ids),
    () => own.length && db.from('spark_topics').delete().eq('user_id', userId).in('id', own),
    () =>
      fromKairos.length &&
      db
        .from('spark_topics')
        .update({ is_archived: true, source_note_ids: [], summary: null })
        .eq('user_id', userId)
        .in('id', fromKairos),
  ];
  for (const step of steps) {
    const result = await step();
    if (result && result.error) throw new Error(result.error.message);
  }
}

/** El tema de una materia de Kairos, aunque esté oculto. */
export async function getTopicBySubject(
  db: Client,
  userId: string,
  subjectId: string
): Promise<SparkTopic | null> {
  const { data } = await db
    .from('spark_topics')
    .select('*')
    .eq('user_id', userId)
    .eq('kairos_subject_id', subjectId)
    .order('created_at', { ascending: true })
    .limit(1);
  return ((data ?? [])[0] as SparkTopic | undefined) ?? null;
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

/** Cierra una sesión abierta. Devuelve false si ya estaba cerrada. */
export async function completeSession(
  db: Client,
  sessionId: string,
  score: number,
  feedback: string
): Promise<boolean> {
  const { data, error } = await db
    .from('spark_learning_sessions')
    .update({
      status: 'completed',
      score,
      feedback,
      ended_at: new Date().toISOString(),
    })
    .eq('id', sessionId)
    .eq('status', 'active')
    .select('id');
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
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

/** Errores sin corregir, los más repetidos primero. */
export async function getErrorPatterns(
  db: Client,
  userId: string,
  topicIds?: string[],
  limit = 10
): Promise<SparkErrorPattern[]> {
  let query = db
    .from('spark_error_patterns')
    .select('*')
    .eq('user_id', userId)
    .eq('is_resolved', false)
    .order('frequency', { ascending: false })
    .limit(limit);
  if (topicIds?.length) query = query.in('topic_id', topicIds);
  const { data } = await query;
  return (data ?? []) as SparkErrorPattern[];
}

/**
 * Guarda los huecos detectados en una sesión o prueba. Si el usuario ya
 * tenía uno parecido en el mismo tema, sube su frecuencia (y lo reabre si
 * estaba superado) en vez de duplicarlo. `findKnown` decide cuál es el mismo.
 */
export async function recordErrorPatterns(
  db: Client,
  userId: string,
  errors: {
    topic_id: string | null;
    error_type: SparkErrorPattern['error_type'];
    description: string;
    example: string | null;
  }[],
  findKnown: ErrorMatcher
): Promise<void> {
  if (!errors.length) return;
  const { data } = await db
    .from('spark_error_patterns')
    .select('*')
    .eq('user_id', userId);
  const known = (data ?? []) as SparkErrorPattern[];
  const now = new Date().toISOString();

  for (const item of errors) {
    const match = findKnown(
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
/**
 * La próxima fecha importante: la que anotó la persona en Spark o el evento
 * crítico de su calendario de Focus, la que llegue antes.
 */
export async function getNextDeadline(
  db: Client,
  userId: string,
  timeZone?: string
): Promise<Deadline | null> {
  const now = new Date();
  const [{ data }, profile] = await Promise.all([
    db
      .from('focus_calendar_events')
      .select('start_at')
      .eq('user_id', userId)
      .eq('is_critical', true)
      .gte('start_at', now.toISOString())
      .order('start_at', { ascending: true })
      .limit(1),
    getUserContext(db, userId),
  ]);
  const event = data?.[0] as { start_at: string } | undefined;
  return nearestDeadline(
    nextOwnDeadline(profile?.active_projects ?? [], now, timeZone),
    event ? { days: daysUntil(new Date(event.start_at), now, timeZone), name: null } : null,
  );
}

export async function getDaysToNearestDeadline(
  db: Client,
  userId: string,
  timeZone?: string
): Promise<number | null> {
  return (await getNextDeadline(db, userId, timeZone))?.days ?? null;
}

// ── Flashcards ───────────────────────────────────────────────

/** Tarjetas que tocan hoy, de todos los temas o de uno. */
export async function getDueFlashcards(
  db: Client,
  userId: string,
  topicId?: string
): Promise<import('@/modules/spark/types').SparkFlashcard[]> {
  let query = db
    .from('spark_flashcards')
    .select('*')
    .eq('user_id', userId)
    .eq('is_archived', false)
    .lte('next_review_at', new Date().toISOString())
    .order('next_review_at', { ascending: true });
  if (topicId) query = query.eq('topic_id', topicId);
  const { data } = await query;
  return (data ?? []) as import('@/modules/spark/types').SparkFlashcard[];
}

/** Cuándo vuelve la próxima tarjeta; null si no hay ninguna. */
export async function getNextFlashcardDate(db: Client, userId: string): Promise<string | null> {
  const { data } = await db
    .from('spark_flashcards')
    .select('next_review_at')
    .eq('user_id', userId)
    .eq('is_archived', false)
    .order('next_review_at', { ascending: true })
    .limit(1);
  return (data?.[0] as { next_review_at: string } | undefined)?.next_review_at ?? null;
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

// ── Resultado de una sesión ──────────────────────────────────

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

/** Hora de cada turno por sesión, para medir el tiempo de estudio. */
export async function getTurnTimes(
  db: Client,
  sessionIds: string[]
): Promise<Map<string, string[]>> {
  const times = new Map<string, string[]>();
  if (!sessionIds.length) return times;
  const { data } = await db
    .from('spark_session_turns')
    .select('session_id, created_at')
    .in('session_id', sessionIds);
  for (const row of (data ?? []) as { session_id: string; created_at: string }[]) {
    times.set(row.session_id, [...(times.get(row.session_id) ?? []), row.created_at]);
  }
  return times;
}

// ── Rate limit ───────────────────────────────────────────────

// Read-only check. Use before kicking off an AI call so a failed call
// doesn't burn the user's daily quota. Pair with `incrementRateLimit`
// after the call confirms success (first token received).
export async function checkRateLimit(
  db: Client,
  userId: string,
): Promise<{ allowed: boolean; current: number }> {
  const today = new Date().toISOString().slice(0, 10);
  const { data: existing } = await db
    .from('spark_rate_limits')
    .select('count')
    .eq('user_id', userId)
    .eq('day', today)
    .maybeSingle();
  const current = (existing as { count: number } | null)?.count ?? 0;
  return { allowed: current < DAILY_AI_LIMIT, current };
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
