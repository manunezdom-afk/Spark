import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getKairosSnapshot } from "@/lib/spark/kairos-bridge";
import { activeSubjects, subjectNoteIds } from "@/lib/spark/kairos-sync";
import { getTopics } from "@/lib/spark/queries";

export interface KairosSubjectOption {
  id: string;
  name: string;
  color: string | null;
  term: string | null;
  note_ids: string[];
  /** Ya es un tema visible en Spark. */
  added: boolean;
}

/** Las materias de Kairos que se pueden traer a Spark. */
export async function GET() {
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  const [snapshot, topics] = await Promise.all([
    getKairosSnapshot(db, user.id),
    getTopics(db, user.id),
  ]);
  const added = new Set(topics.map((t) => t.kairos_subject_id));
  const subjects: KairosSubjectOption[] = snapshot
    ? activeSubjects(snapshot).map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color ?? null,
        term: s.term ?? null,
        note_ids: subjectNoteIds(snapshot, s.id),
        added: added.has(s.id),
      }))
    : [];
  return NextResponse.json({ connected: snapshot !== null, subjects });
}
