import type { SupabaseClient } from '@supabase/supabase-js';

import { fitMaterial } from '@/modules/spark/material';

import type { TopicMaterial } from '@/modules/spark/types';

import { blockText } from './kairos-blocks';

// Lectura de los apuntes de Kairos. Spark nunca escribe ahí.

export type KairosBlock = {
  id: string;
  sessionId: string;
  type: string;
  order: number;
  pinned?: boolean;
  /** Títulos. */
  text?: string;
  body?: string;
  /** Formatos anteriores de Kairos. */
  content?: string;
  /** Listas. */
  items?: string[];
  title?: string;
  /** Definiciones. */
  term?: string;
  definition?: string;
  /** Fórmulas. */
  expression?: string;
  caption?: string;
  /** Dudas. */
  question?: string;
  answer?: string;
  resolved?: boolean;
  /** Preguntas de examen. */
  prompt?: string;
  expectedAnswer?: string;
};

export type KairosExtraction = {
  id: string;
  sessionId: string;
  kind: string;
  title: string;
  body: string;
  reviewState: string;
};

export type KairosSession = {
  id: string;
  subjectId: string;
  parentSessionId?: string;
  title: string;
  date?: string;
};

export type KairosSubject = {
  id: string;
  name: string;
  emoji?: string;
  color?: string;
  term?: string;
  archived?: boolean;
  demo?: boolean;
};

export type KairosSnapshot = {
  subjects?: KairosSubject[];
  sessions?: KairosSession[];
  blocks?: KairosBlock[];
  extractions?: KairosExtraction[];
};

/** Unas 4000 palabras repartidas entre las clases que entran en la sesión. */
const KAIROS_LIMIT = 24_000;

const USEFUL_EXTRACTION_KINDS = new Set(['concept', 'summary']);

export async function getKairosSnapshot(
  db: SupabaseClient,
  userId: string,
): Promise<KairosSnapshot | null> {
  const { data, error } = await db
    .from('kairos_snapshots')
    .select('data')
    .eq('user_id', userId)
    .single();

  if (error || !data?.data) return null;

  // Kairos sube el sobre de zustand-persist `{ state, version }`; en datos
  // antiguos el estado puede venir en la raíz.
  const envelope = data.data as { state?: unknown } | KairosSnapshot;
  const inner =
    envelope && typeof envelope === 'object' && 'state' in envelope && envelope.state
      ? (envelope.state as KairosSnapshot)
      : (envelope as KairosSnapshot);

  return inner ?? null;
}

/**
 * Los apuntes elegidos y todas sus subpáginas. Elegir «Renacimiento» incluye
 * lo que cuelga de ella sin tener que marcarlo.
 */
export function expandKairosDescendants(
  snapshot: KairosSnapshot,
  rootIds: string[],
): string[] {
  if (!rootIds.length || !snapshot.sessions?.length) return rootIds;
  const children = childrenByParent(snapshot);
  const visited = new Set<string>();
  const stack = [...rootIds];
  while (stack.length) {
    const id = stack.pop()!;
    if (visited.has(id)) continue;
    visited.add(id);
    stack.push(...(children.get(id) ?? []).map((s) => s.id));
  }
  return Array.from(visited);
}

/** Los mismos apuntes en el orden de Kairos: cada uno seguido de sus subpáginas. */
function orderedNotes(snapshot: KairosSnapshot, rootIds: string[]): KairosSession[] {
  const byId = new Map((snapshot.sessions ?? []).map((s) => [s.id, s]));
  const children = childrenByParent(snapshot);
  const selected = new Set(rootIds);
  const visited = new Set<string>();
  const ordered: KairosSession[] = [];

  const visit = (note: KairosSession | undefined) => {
    if (!note || visited.has(note.id)) return;
    visited.add(note.id);
    ordered.push(note);
    (children.get(note.id) ?? []).forEach(visit);
  };
  // Un apunte cuya página madre también está elegida entra con ella.
  for (const id of rootIds) {
    const parent = byId.get(id)?.parentSessionId;
    if (!parent || !selected.has(parent)) visit(byId.get(id));
  }
  return ordered;
}

function childrenByParent(snapshot: KairosSnapshot): Map<string, KairosSession[]> {
  const map = new Map<string, KairosSession[]>();
  for (const note of snapshot.sessions ?? []) {
    if (!note.parentSessionId) continue;
    map.set(note.parentSessionId, [...(map.get(note.parentSessionId) ?? []), note]);
  }
  return map;
}

/** Los bloques de un apunte como se ven en Kairos: primero los fijados. */
export function noteBlocks(snapshot: KairosSnapshot, noteId: string): KairosBlock[] {
  return (snapshot.blocks ?? [])
    .filter((b) => b.sessionId === noteId)
    .sort((a, b) => Number(b.pinned ?? false) - Number(a.pinned ?? false) || a.order - b.order);
}

function noteLines(snapshot: KairosSnapshot, noteId: string): string[] {
  const extractions = (snapshot.extractions ?? []).filter(
    (e) =>
      e.sessionId === noteId &&
      USEFUL_EXTRACTION_KINDS.has(e.kind) &&
      e.reviewState !== 'rejected',
  );
  return [
    ...noteBlocks(snapshot, noteId).map(blockText),
    ...extractions.map(
      (e) => `**${e.kind === 'concept' ? 'Concepto (IA)' : 'Resumen (IA)'}**: ${e.title} — ${e.body}`,
    ),
  ].filter(Boolean);
}

/** Lo que dicen estos apuntes, sin sus títulos ni fechas. Vacío si no hay nada. */
export async function getKairosText(
  db: SupabaseClient,
  userId: string,
  sourceNoteIds: string[],
): Promise<string> {
  const snapshot = sourceNoteIds.length ? await getKairosSnapshot(db, userId) : null;
  if (!snapshot) return '';
  return orderedNotes(snapshot, sourceNoteIds)
    .flatMap((note) => noteLines(snapshot, note.id))
    .join('\n');
}

/** Los apuntes de clase listos para Nova. Null si no hay nada escrito. */
export async function buildKairosContext(
  db: SupabaseClient,
  userId: string,
  sourceNoteIds: string[],
): Promise<string | null> {
  if (!sourceNoteIds.length) return null;
  const snapshot = await getKairosSnapshot(db, userId);
  if (!snapshot) return null;

  const sections = orderedNotes(snapshot, sourceNoteIds).flatMap((note) => {
    const lines = noteLines(snapshot, note.id);
    if (!lines.length) return [];
    const date = note.date ? ` (${note.date.slice(0, 10)})` : '';
    return [`### ${note.title || 'Sin título'}${date}\n${lines.join('\n')}`];
  });
  if (!sections.length) return null;

  return [
    '## Notas de Kairos del estudiante',
    'Son sus apuntes de clase sobre este tema. Entrena con lo que dicen y usa sus mismos términos. Si hay una duda sin resolver, es un buen punto para trabajar:',
    ...fitMaterial(sections, KAIROS_LIMIT),
  ].join('\n\n');
}

/** Los apuntes que se pueden elegir para una sesión, con lo que tiene escrito cada uno. */
export async function getTopicMaterials(
  db: SupabaseClient,
  userId: string,
  topicSourceNoteIds: string[],
): Promise<TopicMaterial[]> {
  if (!topicSourceNoteIds.length) return [];
  const snapshot = await getKairosSnapshot(db, userId);
  if (!snapshot?.sessions?.length) return [];

  const notes = orderedNotes(snapshot, topicSourceNoteIds);
  const included = new Set(notes.map((n) => n.id));
  const withChildren = new Set(notes.map((n) => n.parentSessionId));
  return notes.map((note) => ({
    id: note.id,
    title: note.title,
    date: note.date ?? null,
    parent_id:
      note.parentSessionId && included.has(note.parentSessionId) ? note.parentSessionId : null,
    word_count: noteLines(snapshot, note.id).join(' ').split(/\s+/).filter(Boolean).length,
    has_children: withChildren.has(note.id),
  }));
}
