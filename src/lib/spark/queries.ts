// Todas las queries de Spark en un solo lugar.
// Reciben el cliente de Supabase como argumento para ser agnósticas
// al contexto (server component, route handler, test).

import type {
  LearningEngine,
  SparkUserContext,
  SparkTopic,
  SparkMasteryState,
  SparkLearningSession,
  SparkSessionTurn,
  SparkErrorPattern,
  SparkFlashcard,
  TopicInfo,
} from '@/modules/spark/types';

import type { CardInfo, CardText } from '@/lib/spark/cards';
import type { ErrorMatcher } from '@/lib/spark/error-matching';
import { isExamAbout, nextFocusExam, type FocusEvent } from '@/lib/spark/exams';
import { aiUsage, type AiUsage } from '@/lib/spark/limits';
import { nearestDeadline, nextOwnDeadline, type Deadline } from '@/lib/spark/user-context';
import { allRows, assertRead, row, rows } from '@/lib/supabase/read';

type Client = Awaited<ReturnType<typeof import('@/lib/supabase/server').getSupabaseServerClient>>;

// ── User Context ─────────────────────────────────────────────

export async function getUserContext(
  db: Client,
  userId: string
): Promise<SparkUserContext | null> {
  return row<SparkUserContext>(
    await db
      .from('spark_user_context')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle()
  );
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

type TopicRow = Omit<SparkTopic, 'has_notes'>;

const toTopic = (stored: TopicRow): SparkTopic => ({
  ...stored,
  has_notes: Boolean(stored.summary?.trim()),
});

const TOPIC_INFO =
  'id, user_id, title, source_note_ids, tags, category, is_archived, is_demo, kairos_subject_id, kairos_color, created_at, updated_at';

/** Los temas de la persona, sin el texto de sus apuntes. */
export async function getTopics(
  db: Client,
  userId: string
): Promise<TopicInfo[]> {
  const own = (columns: string) =>
    db.from('spark_topics').select(columns).eq('user_id', userId).eq('is_archived', false);
  const [topics, withNotes] = await Promise.all([
    own(TOPIC_INFO).order('updated_at', { ascending: false }),
    own('id').not('summary', 'is', null).neq('summary', ''),
  ]);
  const written = new Set(rows<{ id: string }>(withNotes).map((t) => t.id));
  return rows<Omit<TopicInfo, 'has_notes'>>(topics).map((topic) => ({
    ...topic,
    has_notes: written.has(topic.id),
  }));
}

export async function getTopicsByIds(
  db: Client,
  topicIds: string[]
): Promise<SparkTopic[]> {
  if (!topicIds.length) return [];
  return rows<TopicRow>(
    await db
      .from('spark_topics')
      .select('*')
      .in('id', topicIds)
  ).map(toTopic);
}

export async function getTopic(
  db: Client,
  topicId: string
): Promise<SparkTopic | null> {
  const stored = row<TopicRow>(
    await db
      .from('spark_topics')
      .select('*')
      .eq('id', topicId)
      .maybeSingle()
  );
  return stored && toTopic(stored);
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
  return toTopic(data as TopicRow);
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
  return toTopic(data as TopicRow);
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
  const [topic] = rows<TopicRow>(
    await db
      .from('spark_topics')
      .select('*')
      .eq('user_id', userId)
      .eq('kairos_subject_id', subjectId)
      .order('created_at', { ascending: true })
      .limit(1)
  );
  return topic ? toTopic(topic) : null;
}

// ── Mastery States ───────────────────────────────────────────

export async function getMasteryStates(
  db: Client,
  userId: string,
  topicIds: string[]
): Promise<SparkMasteryState[]> {
  if (!topicIds.length) return [];
  return rows<SparkMasteryState>(
    await db
      .from('spark_mastery_states')
      .select('*')
      .eq('user_id', userId)
      .in('topic_id', topicIds)
  );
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

/**
 * La tabla solo acepta los métodos que ya conoce. Uno que todavía no está en
 * ella se guarda como Preguntas guiadas con su marca, y al leerlo vuelve a ser
 * el que era: el resto de la app no nota la diferencia. Feynman deja de
 * necesitarla con la migración 20261224000001.
 */
const METHOD_MARKS: Partial<Record<LearningEngine, string>> = {
  feynman: 'metodo:feynman',
  recall: 'metodo:memoria',
  cloze: 'metodo:completar',
  contrast: 'metodo:comparar',
  practice: 'metodo:ejercicios',
  oral: 'metodo:oral',
};

function fromStored(session: SparkLearningSession): SparkLearningSession {
  if (session.engine !== 'socratic' || !session.persona) return session;
  const engine = (Object.keys(METHOD_MARKS) as LearningEngine[]).find(
    (e) => METHOD_MARKS[e] === session.persona,
  );
  return engine ? { ...session, engine, persona: null } : session;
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
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data, error } = await db
      .from('spark_learning_sessions')
      .insert(row)
      .select()
      .single();
    if (!error) return fromStored(data as SparkLearningSession);
    // 23514: el nombre del método no está entre los que acepta la tabla.
    const mark = METHOD_MARKS[row.engine as LearningEngine];
    if (error.code === '23514' && mark) {
      row.engine = 'socratic';
      row.persona = mark;
      continue;
    }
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
  const stored = row<SparkLearningSession>(
    await db
      .from('spark_learning_sessions')
      .select('*')
      .eq('id', sessionId)
      .maybeSingle()
  );
  return stored && fromStored(stored);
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
  return rows<SparkLearningSession>(await query).map(fromStored);
}

/**
 * Los temas de cada sesión terminada antes de un momento, sin contar las
 * pruebas. Las veces que sale un tema son las partes de sus apuntes que ya
 * trabajó.
 */
export async function getTrainedTopicIds(
  db: Client,
  userId: string,
  topicIds: string[],
  before: string
): Promise<string[]> {
  return rows<Pick<SparkLearningSession, 'topic_ids'>>(
    await db
      .from('spark_learning_sessions')
      .select('topic_ids')
      .eq('user_id', userId)
      .eq('status', 'completed')
      .not('engine', 'in', '(test_alternativas,test_desarrollo)')
      .overlaps('topic_ids', topicIds)
      .lt('ended_at', before)
  ).flatMap((session) => session.topic_ids);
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
  return rows<SparkSessionTurn>(
    await db
      .from('spark_session_turns')
      .select('*')
      .eq('session_id', sessionId)
      .order('turn_index', { ascending: true })
  );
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
  const last = row<{ turn_index: number }>(
    await db
      .from('spark_session_turns')
      .select('turn_index')
      .eq('session_id', sessionId)
      .order('turn_index', { ascending: false })
      .limit(1)
      .maybeSingle()
  );
  return (last?.turn_index ?? -1) + 1;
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
  return rows<SparkErrorPattern>(await query);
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
  const known = rows<SparkErrorPattern>(
    await db.from('spark_error_patterns').select('*').eq('user_id', userId)
  );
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
  return rows<SparkErrorPattern>(
    await db
      .from('spark_error_patterns')
      .select('*')
      .eq('user_id', userId)
      .eq('is_resolved', true)
      .order('updated_at', { ascending: false })
      .limit(limit)
  );
}

// ── Fechas (propias y del calendario de Focus) ───────────────

/** Hasta dónde se mira el calendario de Focus. */
const EXAM_HORIZON_DAYS = 90;

/**
 * La próxima prueba o entrega: la que anotó la persona en Spark o la de su
 * calendario de Focus, la que llegue antes. Con `topics`, solo cuentan las que
 * tratan de esos temas. Focus es otra app: si no responde, Spark sigue con lo
 * suyo.
 */
export async function getNextDeadline(
  db: Client,
  userId: string,
  timeZone?: string,
  topics?: SparkTopic[]
): Promise<Deadline | null> {
  const counts = (name: string) => !topics || isExamAbout(name, topics);
  const now = new Date();
  const horizon = new Date(now.getTime() + EXAM_HORIZON_DAYS * 86_400_000);
  const [{ data: events }, profile] = await Promise.all([
    db
      .from('focus_events')
      .select('title, start_time')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .gte('start_time', now.toISOString())
      .lte('start_time', horizon.toISOString())
      .order('start_time', { ascending: true }),
    getUserContext(db, userId),
  ]);
  return nearestDeadline(
    nextOwnDeadline(
      (profile?.active_projects ?? []).filter((d) => counts(d.name)),
      now,
      timeZone,
    ),
    nextFocusExam(
      ((events ?? []) as FocusEvent[]).filter((e) => counts(e.title)),
      now,
      timeZone,
    ),
  );
}

// ── Flashcards ───────────────────────────────────────────────

/** Un tema, las tarjetas que no tienen (`null`) o todas (sin decirlo). */
type DeckFilter = { topicId?: string | null };

/**
 * Las tarjetas que tocan hasta `until`, la más atrasada primero. Con `ahead`
 * entran también las que aún no tocan, hasta ese número: es para practicar.
 */
export async function getReviewCards(
  db: Client,
  userId: string,
  { until, topicId, ahead }: DeckFilter & { until: Date; ahead?: number }
): Promise<SparkFlashcard[]> {
  let query = db
    .from('spark_flashcards')
    .select('*')
    .eq('user_id', userId)
    .eq('is_archived', false)
    .order('next_review_at', { ascending: true });
  query = ahead ? query.limit(ahead) : query.lt('next_review_at', until.toISOString());
  if (topicId) query = query.eq('topic_id', topicId);
  else if (topicId === null) query = query.is('topic_id', null);
  return rows<SparkFlashcard>(await query);
}

/** Cuándo vuelve la próxima tarjeta; null si no hay ninguna. */
export async function getNextFlashcardDate(db: Client, userId: string): Promise<string | null> {
  const [next] = rows<{ next_review_at: string }>(
    await db
      .from('spark_flashcards')
      .select('next_review_at')
      .eq('user_id', userId)
      .eq('is_archived', false)
      .order('next_review_at', { ascending: true })
      .limit(1)
  );
  return next?.next_review_at ?? null;
}

export async function getFlashcard(
  db: Client,
  cardId: string
): Promise<SparkFlashcard | null> {
  return row<SparkFlashcard>(
    await db
      .from('spark_flashcards')
      .select('*')
      .eq('id', cardId)
      .maybeSingle()
  );
}

/** Las tarjetas guardadas sin su texto: para contarlas y agruparlas. */
export async function getCardInfos(
  db: Client,
  userId: string,
  topicId?: string
): Promise<CardInfo[]> {
  return allRows<CardInfo>((from, to) => {
    const saved = db
      .from('spark_flashcards')
      .select('id, topic_id, interval_days, last_reviewed_at, next_review_at')
      .eq('user_id', userId)
      .eq('is_archived', false);
    return (topicId ? saved.eq('topic_id', topicId) : saved).order('id').range(from, to);
  });
}

/** Las tarjetas de un tema (o las que no tienen), la más nueva primero. */
export async function getDeckCards(
  db: Client,
  userId: string,
  topicId: string | null
): Promise<SparkFlashcard[]> {
  const cards = db
    .from('spark_flashcards')
    .select('*')
    .eq('user_id', userId)
    .eq('is_archived', false);
  return rows<SparkFlashcard>(
    await (topicId ? cards.eq('topic_id', topicId) : cards.is('topic_id', null)).order(
      'created_at',
      { ascending: false }
    )
  );
}

/** Cambia el texto de una tarjeta, o la quita del repaso. False si no es suya. */
export async function editFlashcard(
  db: Client,
  userId: string,
  cardId: string,
  patch: Partial<CardText & { is_archived: boolean }>
): Promise<boolean> {
  const changed = rows<{ id: string }>(
    await db
      .from('spark_flashcards')
      .update(patch)
      .eq('id', cardId)
      .eq('user_id', userId)
      .select('id')
  );
  return changed.length > 0;
}

const cardKey = (card: { front: string }) => card.front.trim().toLowerCase();

/**
 * Guarda tarjetas nuevas y devuelve cuántas quedaron: omite las repetidas y
 * las que la persona ya había quitado. Escritas a mano (`byHand`), una que
 * quitó antes sí puede volver. Con `missedIn`, son de lo que se le escapó en
 * esa sesión: las que ya tenía vuelven a hoy, aunque les faltaran semanas.
 */
export async function insertFlashcards(
  db: Client,
  userId: string,
  incoming: (CardText & { topic_id: string | null; session_id: string | null })[],
  { byHand = false, missedIn }: { byHand?: boolean; missedIn?: string } = {}
): Promise<number> {
  if (!incoming.length) return 0;
  const existing = await allRows<{ id: string; front: string; is_archived: boolean }>((from, to) => {
    const saved = db.from('spark_flashcards').select('id, front, is_archived').eq('user_id', userId);
    return (byHand ? saved.eq('is_archived', false) : saved).order('id').range(from, to);
  });
  if (missedIn) {
    const missed = new Set(incoming.map(cardKey));
    const again = existing.filter((c) => !c.is_archived && missed.has(cardKey(c)));
    if (again.length) {
      const { error } = await db
        .from('spark_flashcards')
        .update({ next_review_at: new Date().toISOString(), session_id: missedIn })
        .eq('user_id', userId)
        .in('id', again.map((c) => c.id));
      if (error) throw new Error(error.message);
    }
  }
  const seen = new Set(existing.map(cardKey));
  const cards = incoming.filter((c) => {
    const key = cardKey(c);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (!cards.length) return 0;
  const fresh = cards.map((c) => ({
    user_id: userId,
    topic_id: c.topic_id,
    session_id: c.session_id,
    front: c.front,
    back: c.back,
    hint: c.hint ?? null,
  }));
  const { error } = await db.from('spark_flashcards').insert(fresh);
  if (error) throw new Error(error.message);
  return fresh.length;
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
  return rows<SparkMasteryState>(
    await db
      .from('spark_mastery_states')
      .select('*')
      .eq('user_id', userId)
      .order('mastery_score', { ascending: true })
  );
}

/** Cuántas tarjetas tocan hasta `until`. */
export async function getDueFlashcardsCount(
  db: Client,
  userId: string,
  until: Date
): Promise<number> {
  const { count, error } = await db
    .from('spark_flashcards')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_archived', false)
    .lt('next_review_at', until.toISOString());
  assertRead(error);
  return count ?? 0;
}

// ── Resultado de una sesión ──────────────────────────────────

export async function getFlashcardsBySession(
  db: Client,
  sessionId: string
): Promise<SparkFlashcard[]> {
  return rows<SparkFlashcard>(
    await db
      .from('spark_flashcards')
      .select('*')
      .eq('session_id', sessionId)
      .eq('is_archived', false)
      .order('created_at', { ascending: true })
  );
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
  return rows<SparkLearningSession>(
    await db
      .from('spark_learning_sessions')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'completed')
      .gte('ended_at', cutoff)
      .order('ended_at', { ascending: false })
  ).map(fromStored);
}

/** Hora de cada turno por sesión, para medir el tiempo de estudio. */
export async function getTurnTimes(
  db: Client,
  sessionIds: string[]
): Promise<Map<string, string[]>> {
  const times = new Map<string, string[]>();
  if (!sessionIds.length) return times;
  const turns = rows<{ session_id: string; created_at: string }>(
    await db.from('spark_session_turns').select('session_id, created_at').in('session_id', sessionIds)
  );
  for (const turn of turns) {
    times.set(turn.session_id, [...(times.get(turn.session_id) ?? []), turn.created_at]);
  }
  return times;
}

// ── Rate limit ───────────────────────────────────────────────

type Person = { id: string; is_anonymous?: boolean };

async function usedToday(db: Client, userId: string): Promise<number> {
  const day = row<{ count: number }>(
    await db
      .from('spark_rate_limits')
      .select('count')
      .eq('user_id', userId)
      .eq('day', new Date().toISOString().slice(0, 10))
      .maybeSingle()
  );
  return day?.count ?? 0;
}

/**
 * Cuánto le queda hoy. Se mira antes de llamar a la IA y se descuenta con
 * `spendAiUse` solo cuando respondió: un fallo nunca gasta el cupo.
 */
export async function getAiUsage(db: Client, user: Person): Promise<AiUsage> {
  return aiUsage(await usedToday(db, user.id), user.is_anonymous === true);
}

export async function spendAiUse(db: Client, user: Person): Promise<AiUsage> {
  const count = (await usedToday(db, user.id)) + 1;
  await db
    .from('spark_rate_limits')
    .upsert(
      { user_id: user.id, day: new Date().toISOString().slice(0, 10), count },
      { onConflict: 'user_id,day' }
    );
  return aiUsage(count, user.is_anonymous === true);
}
