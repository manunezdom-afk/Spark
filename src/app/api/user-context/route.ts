import { NextResponse, type NextRequest } from "next/server";

import { upsertUserContext } from "@/lib/spark/queries";
import { readProfilePatch } from "@/lib/spark/user-context";
import { getSupabaseServerClient } from "@/lib/supabase/server";

/** Guarda el perfil. Un cuerpo vacío lo crea en blanco: así se salta la bienvenida. */
export async function PUT(request: NextRequest) {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });
  }

  const patch = readProfilePatch(await request.json().catch(() => null));
  if (!patch) return NextResponse.json({ error: "Cuerpo inválido." }, { status: 400 });

  try {
    return NextResponse.json({ context: await upsertUserContext(db, user.id, patch) });
  } catch (err) {
    console.error("[user-context] no se pudo guardar", err);
    return NextResponse.json({ error: "No pude guardar tus datos. Intenta de nuevo." }, { status: 500 });
  }
}
