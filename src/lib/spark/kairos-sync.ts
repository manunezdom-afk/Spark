import type { SparkTopic } from '@/modules/spark/types';

import type { KairosSnapshot, KairosSubject } from './kairos-bridge';

export type LinkedTopic = Pick<
  SparkTopic,
  'id' | 'kairos_subject_id' | 'source_note_ids' | 'is_archived'
>;

export interface SyncPlan {
  create: { subject: KairosSubject; noteIds: string[] }[];
  update: {
    id: string;
    patch: Partial<Pick<SparkTopic, 'source_note_ids' | 'is_archived'>>;
  }[];
  /** La materia ya no existe en Kairos, pero hay progreso: el tema se queda sin vínculo. */
  unlink: string[];
  /** La materia ya no existe y nunca se entrenó. */
  remove: string[];
}

/** Las materias que se pueden estudiar en Spark. */
export function activeSubjects(snapshot: KairosSnapshot): KairosSubject[] {
  return (snapshot.subjects ?? []).filter((s) => !s.archived && !s.demo);
}

/** Los apuntes principales de una materia; las subpáginas entran con ellos. */
export function subjectNoteIds(snapshot: KairosSnapshot, subjectId: string): string[] {
  return (snapshot.sessions ?? [])
    .filter((s) => s.subjectId === subjectId && !s.parentSessionId)
    .map((s) => s.id);
}

/**
 * Qué cambiar en Spark para seguir a Kairos, sin perder nunca progreso.
 * Devuelve null si el guardado de Kairos no trae la lista de materias: no se
 * puede distinguir «las borró» de «no se pudo leer».
 *
 * Un tema oculto y sin apuntes es uno que la persona borró en Spark: no vuelve.
 * Oculto con apuntes es una materia archivada en Kairos: vuelve al reactivarla.
 */
export function planKairosSync(
  snapshot: KairosSnapshot,
  topics: LinkedTopic[],
  trained: Set<string>,
): SyncPlan | null {
  if (!Array.isArray(snapshot.subjects)) return null;
  const plan: SyncPlan = { create: [], update: [], unlink: [], remove: [] };

  for (const subject of activeSubjects(snapshot)) {
    const noteIds = subjectNoteIds(snapshot, subject.id);
    const linked = topics.filter((t) => t.kairos_subject_id === subject.id);
    if (!linked.length) plan.create.push({ subject, noteIds });

    // Dos sincronizaciones a la vez pudieron crear la misma materia dos veces.
    const visible = linked.filter((t) => !t.is_archived);
    const main = visible.find((t) => trained.has(t.id)) ?? visible[0];
    for (const topic of linked) {
      if (main && topic !== main && !topic.is_archived && !trained.has(topic.id)) {
        plan.remove.push(topic.id);
        continue;
      }
      if (topic.is_archived && (main || !topic.source_note_ids.length)) continue;
      const patch: SyncPlan['update'][number]['patch'] = {};
      if (topic.is_archived) patch.is_archived = false;
      if (!sameNotes(topic.source_note_ids, noteIds)) patch.source_note_ids = noteIds;
      if (Object.keys(patch).length) plan.update.push({ id: topic.id, patch });
    }
  }

  const known = new Map(snapshot.subjects.map((s) => [s.id, s]));
  for (const topic of topics) {
    if (topic.is_archived) continue;
    const subject = known.get(topic.kairos_subject_id ?? '');
    if (subject && !subject.demo) {
      if (subject.archived) plan.update.push({ id: topic.id, patch: { is_archived: true } });
      continue;
    }
    (trained.has(topic.id) ? plan.unlink : plan.remove).push(topic.id);
  }
  return plan;
}

function sameNotes(a: string[], b: string[]): boolean {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}
