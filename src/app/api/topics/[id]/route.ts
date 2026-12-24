import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getTopic, updateTopic, deleteTopic } from "@/lib/spark/queries";
import type { SparkTopic } from "@/modules/spark/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const topic = await getTopic(db, id);
  if (!topic || topic.user_id !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ topic });
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const existing = await getTopic(db, id);
  if (!existing || existing.user_id !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Solo se aceptan los campos que el usuario puede editar.
  const body = (await request.json().catch(() => ({}))) as Partial<SparkTopic>;
  const patch: Parameters<typeof updateTopic>[2] = {};
  if (typeof body.title === "string") {
    if (!body.title.trim()) {
      return NextResponse.json({ error: "El título no puede quedar vacío." }, { status: 400 });
    }
    patch.title = body.title.trim();
  }
  if (body.summary === null || typeof body.summary === "string") patch.summary = body.summary?.trim() || null;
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
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const existing = await getTopic(db, id);
  if (!existing || existing.user_id !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await deleteTopic(db, id);
  return NextResponse.json({ ok: true });
}
