import { NextResponse } from "next/server";

import { CARD_LIMITS, type CardText } from "@/lib/spark/cards";
import { editFlashcard } from "@/lib/spark/queries";
import { getSupabaseServerClient } from "@/lib/supabase/server";

type RouteContext = { params: Promise<{ id: string }> };

/** Corrige una tarjeta. `is_archived` la quita del repaso o la devuelve. */
export async function PATCH(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as Partial<CardText & { is_archived: boolean }>;
  const patch: Parameters<typeof editFlashcard>[3] = {};
  for (const side of ["front", "back"] as const) {
    if (typeof body[side] !== "string") continue;
    const text = body[side].trim().slice(0, CARD_LIMITS[side]);
    if (!text) {
      return NextResponse.json({ error: "La pregunta y la respuesta no pueden quedar vacías." }, { status: 400 });
    }
    patch[side] = text;
  }
  if (body.hint === null || typeof body.hint === "string") {
    patch.hint = body.hint?.trim().slice(0, CARD_LIMITS.hint) || null;
  }
  if (typeof body.is_archived === "boolean") patch.is_archived = body.is_archived;
  if (!Object.keys(patch).length) {
    return NextResponse.json({ error: "No hay nada que cambiar." }, { status: 400 });
  }

  try {
    if (!(await editFlashcard(db, user.id, id, patch))) {
      return NextResponse.json({ error: "No la encontré. Puede que ya se haya borrado." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[flashcards] no se pudo cambiar", { id, err });
    return NextResponse.json({ error: "No pude guardar los cambios. Intenta de nuevo." }, { status: 500 });
  }
}
