import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { setErrorPatternResolved } from "@/lib/spark/queries";

type RouteContext = { params: Promise<{ id: string }> };

/** Marca un error como superado o lo vuelve a abrir. Body: { resolved: boolean } */
export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  const { resolved } = (await request.json().catch(() => ({}))) as { resolved?: boolean };
  if (typeof resolved !== "boolean") {
    return NextResponse.json({ error: "Falta indicar el estado." }, { status: 400 });
  }

  try {
    const found = await setErrorPatternResolved(db, user.id, id, resolved);
    if (!found) return NextResponse.json({ error: "Error no encontrado." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[errors] no se pudo actualizar", { id, err });
    return NextResponse.json({ error: "No pude guardar el cambio." }, { status: 500 });
  }
}
