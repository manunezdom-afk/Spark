import { NextResponse, type NextRequest } from "next/server";
import { firstWords, nameTopic } from "@/lib/ai/name-topic";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  checkRateLimit,
  createTopic,
  getTopicBySubject,
  getTopics,
  incrementRateLimit,
  updateTopic,
} from "@/lib/spark/queries";
import { clearDemoData } from "@/lib/spark/seed-demo";

const MAX_TITLE = 140;
/** Un capítulo largo. A Nova le llega recortado (ver modules/spark/material). */
const MAX_NOTES = 60_000;

export async function GET() {
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });
  const topics = await getTopics(db, user.id);
  return NextResponse.json({ topics });
}

type PostBody = {
  title?: string;
  /** Los apuntes. Sin `title`, Nova les pone nombre. */
  summary?: string | null;
  category?: string | null;
  tags?: string[];
  source_note_ids?: string[];
  kairos_subject_id?: string | null;
  kairos_color?: string | null;
};

export async function POST(request: NextRequest) {
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as PostBody;
  const notes = body.summary?.trim().slice(0, MAX_NOTES) || null;
  let title = body.title?.trim().slice(0, MAX_TITLE) ?? "";
  let category = body.category?.trim() || null;
  if (!title && !notes) {
    return NextResponse.json(
      { error: "Escribe el nombre del tema o pega tus apuntes." },
      { status: 400 },
    );
  }

  try {
    if (!title && notes) {
      const { allowed } = await checkRateLimit(db, user.id);
      if (allowed) {
        const named = await nameTopic(notes);
        title = named.title;
        category = category ?? named.category;
        await incrementRateLimit(db, user.id);
      } else {
        title = firstWords(notes);
      }
    }

    // Una materia que se borró en Spark sigue guardada, oculta: vuelve a mostrarse.
    const linked = body.kairos_subject_id
      ? await getTopicBySubject(db, user.id, body.kairos_subject_id)
      : null;
    if (linked) {
      const topic = await updateTopic(db, linked.id, {
        is_archived: false,
        source_note_ids: body.source_note_ids ?? [],
      });
      return NextResponse.json({ topic });
    }

    const topic = await createTopic(db, user.id, {
      title,
      summary: notes,
      category,
      tags: body.tags ?? [],
      source_note_ids: body.source_note_ids ?? [],
      kairos_subject_id: body.kairos_subject_id ?? null,
      kairos_color: body.kairos_color ?? null,
    });
    // Con un tema propio, los ejemplos sin usar ya no hacen falta.
    await clearDemoData(db, user.id, { keepTrained: true }).catch(() => {});
    return NextResponse.json({ topic }, { status: 201 });
  } catch (err) {
    console.error("[topics] no se pudo crear el tema", err);
    return NextResponse.json({ error: "No pude guardar el tema. Intenta de nuevo." }, { status: 500 });
  }
}
