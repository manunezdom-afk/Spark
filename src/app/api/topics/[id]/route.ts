import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { deleteTopics, getTopic, updateTopic } from "@/lib/spark/queries";
import { MAX_NOTES } from "@/modules/spark/material";
import type { SparkTopic } from "@/modules/spark/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  const topic = await getTopic(db, id);
  if (!topic || topic.user_id !== user.id) {
    return NextResponse.json({ error: "No lo encontré. Puede que ya se haya borrado." }, { status: 404 });
  }
  return NextResponse.json({ topic });
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  const existing = await getTopic(db, id);
  if (!existing || existing.user_id !== user.id) {
    return NextResponse.json({ error: "No lo encontré. Puede que ya se haya borrado." }, { status: 404 });
  }

  // Solo se aceptan los campos que el usuario puede editar.
  const body = (await request.json().catch(() => ({}))) as Partial<SparkTopic> & {
    /** Apuntes que se suman a los que ya tiene. */
    add_notes?: string;
  };
  const patch: Parameters<typeof updateTopic>[2] = {};
  if (typeof body.title === "string") {
    if (!body.title.trim()) {
      return NextResponse.json({ error: "El título no puede quedar vacío." }, { status: 400 });
    }
    patch.title = body.title.trim();
  }
  if (body.summary === null || typeof body.summary === "string") {
    patch.summary = body.summary?.trim().slice(0, MAX_NOTES) || null;
  }
  if (typeof body.add_notes === "string" && body.add_notes.trim()) {
    patch.summary = [existing.summary, body.add_notes.trim()].filter(Boolean).join("\n\n").slice(0, MAX_NOTES);
  }
  if (body.category === null || typeof body.category === "string") patch.category = body.category?.trim() || null;
  if (Array.isArray(body.tags)) patch.tags = body.tags.filter((t) => typeof t === "string");
  if (typeof body.is_archived === "boolean") patch.is_archived = body.is_archived;

  try {
    const updated = await updateTopic(db, id, patch);
    return NextResponse.json({ topic: updated });
  } catch (err) {
    console.error("[topics] no se pudo actualizar", { id, err });
    return NextResponse.json({ error: "No pude guardar los cambios." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  const existing = await getTopic(db, id);
  if (!existing || existing.user_id !== user.id) {
    return NextResponse.json({ error: "No lo encontré. Puede que ya se haya borrado." }, { status: 404 });
  }

  try {
    await deleteTopics(db, user.id, [existing]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[topics] no se pudo borrar", { id, err });
    return NextResponse.json({ error: "No pude borrar el tema. Intenta de nuevo." }, { status: 500 });
  }
}
