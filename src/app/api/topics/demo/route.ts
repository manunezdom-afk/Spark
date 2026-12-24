import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { clearDemoData, seedDemoData } from "@/lib/spark/seed-demo";

/** Crea los temas de ejemplo («Probar con un ejemplo»). Si ya están, devuelve sus ids. */
export async function POST() {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  try {
    const { topicIds } = await seedDemoData(db, user.id);
    return NextResponse.json({ topicIds });
  } catch (err) {
    console.error("[topics/demo]", err);
    return NextResponse.json(
      { error: "No pude crear los ejemplos. Intenta de nuevo." },
      { status: 500 },
    );
  }
}

/** Quita todos los ejemplos, también los ya entrenados: lo pidió la persona. */
export async function DELETE() {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  await clearDemoData(db, user.id, { keepTrained: false });
  return NextResponse.json({ ok: true });
}
