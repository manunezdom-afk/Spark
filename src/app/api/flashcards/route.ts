import { NextResponse } from "next/server";

import { CARD_LIMITS, MAX_NEW_CARDS, type CardText } from "@/lib/spark/cards";
import { getTopic, insertFlashcards } from "@/lib/spark/queries";
import { getSupabaseServerClient } from "@/lib/supabase/server";

interface PostBody {
  topic_id?: string | null;
  cards?: Partial<CardText>[];
}

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/** Tarjetas que la persona escribe o pega. No usa IA. */
export async function POST(request: Request) {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as PostBody;
  const cards = (Array.isArray(body.cards) ? body.cards : [])
    .slice(0, MAX_NEW_CARDS)
    .map((card) => ({
      front: text(card?.front, CARD_LIMITS.front),
      back: text(card?.back, CARD_LIMITS.back),
      hint: text(card?.hint, CARD_LIMITS.hint) || null,
    }))
    .filter((card) => card.front && card.back);
  if (!cards.length) {
    return NextResponse.json({ error: "Escribe la pregunta y la respuesta." }, { status: 400 });
  }

  try {
    const topic = body.topic_id ? await getTopic(db, body.topic_id) : null;
    if (body.topic_id && topic?.user_id !== user.id) {
      return NextResponse.json({ error: "Ese tema ya no existe. Elige otro." }, { status: 404 });
    }
    const created = await insertFlashcards(
      db,
      user.id,
      cards.map((card) => ({ ...card, topic_id: topic?.id ?? null, session_id: null })),
      { byHand: true },
    );
    return NextResponse.json({ created, repeated: cards.length - created }, { status: 201 });
  } catch (err) {
    console.error("[flashcards] no se pudieron guardar", err);
    return NextResponse.json({ error: "No pude guardar. Intenta de nuevo." }, { status: 500 });
  }
}
