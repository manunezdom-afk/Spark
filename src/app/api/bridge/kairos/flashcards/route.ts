import { NextResponse } from "next/server";

import { getSupabaseServerClient } from "@/lib/supabase/server";
import { blockCard } from "@/lib/spark/kairos-blocks";
import { expandKairosDescendants, getKairosSnapshot } from "@/lib/spark/kairos-bridge";
import { getTopic, insertFlashcards } from "@/lib/spark/queries";

/**
 * Convierte en tarjetas lo que ya está escrito en Kairos (preguntas, dudas
 * resueltas, definiciones, conceptos y fórmulas). No usa IA.
 */
export async function POST(req: Request) {
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  const { topicId } = (await req.json().catch(() => ({}))) as { topicId?: string };
  const topic = topicId ? await getTopic(db, topicId) : null;
  if (!topic || topic.user_id !== user.id) {
    return NextResponse.json({ error: "No encontré ese tema." }, { status: 404 });
  }
  const snapshot = topic.source_note_ids.length ? await getKairosSnapshot(db, user.id) : null;
  if (!snapshot) {
    return NextResponse.json({ error: "Este tema no tiene apuntes de Kairos." }, { status: 404 });
  }

  const notes = new Set(expandKairosDescendants(snapshot, topic.source_note_ids));
  const cards = (snapshot.blocks ?? []).flatMap((block) => {
    const card = notes.has(block.sessionId) ? blockCard(block) : null;
    return card ? [{ ...card, topic_id: topic.id, session_id: null }] : [];
  });
  try {
    const created = await insertFlashcards(db, user.id, cards);
    return NextResponse.json({ created, found: cards.length });
  } catch (err) {
    console.error("[kairos/flashcards]", err);
    return NextResponse.json({ error: "No pude guardar las tarjetas." }, { status: 500 });
  }
}
