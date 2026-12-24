import { NextResponse } from "next/server";

import { rows } from "@/lib/supabase/read";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getKairosSnapshot } from "@/lib/spark/kairos-bridge";
import { planKairosSync, type LinkedTopic } from "@/lib/spark/kairos-sync";
import { createTopic, deleteTopics, getSessions, updateTopic } from "@/lib/spark/queries";
import { clearDemoData } from "@/lib/spark/seed-demo";

/**
 * Pone los temas de Spark al día con las materias de Kairos: agrega las
 * nuevas, actualiza sus apuntes y oculta las archivadas.
 */
export async function POST() {
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  const nothing = { created: 0, updated: 0 };
  const snapshot = await getKairosSnapshot(db, user.id);
  if (!snapshot) return NextResponse.json(nothing);

  const linked = rows<LinkedTopic>(
    await db
      .from("spark_topics")
      .select("id, kairos_subject_id, source_note_ids, is_archived")
      .eq("user_id", user.id)
      .not("kairos_subject_id", "is", null)
      .order("created_at", { ascending: true }),
  );
  const sessions = linked.length ? await getSessions(db, user.id) : [];
  const plan = planKairosSync(snapshot, linked, new Set(sessions.flatMap((s) => s.topic_ids)));
  if (!plan) return NextResponse.json(nothing);

  try {
    for (const { subject, noteIds } of plan.create) {
      await createTopic(db, user.id, {
        title: subject.name,
        category: subject.term ?? null,
        source_note_ids: noteIds,
        kairos_subject_id: subject.id,
        kairos_color: subject.color ?? null,
      });
    }
    if (plan.create.length) await clearDemoData(db, user.id, { keepTrained: true });
    for (const { id, patch } of plan.update) await updateTopic(db, id, patch);
    for (const id of plan.unlink) {
      await updateTopic(db, id, { kairos_subject_id: null, kairos_color: null, source_note_ids: [] });
    }
    await deleteTopics(db, user.id, plan.remove.map((id) => ({ id, kairos_subject_id: null })));
  } catch (err) {
    console.error("[kairos/sync]", err);
    return NextResponse.json({ error: "No pude sincronizar con Kairos." }, { status: 500 });
  }

  return NextResponse.json({
    created: plan.create.length,
    updated: plan.update.length + plan.unlink.length + plan.remove.length,
  });
}
