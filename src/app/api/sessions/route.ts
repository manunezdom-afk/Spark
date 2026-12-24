import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  createSession,
  deleteSessions,
  getNextDeadline,
  getSessions,
  getTopicsByIds,
} from "@/lib/spark/queries";
import {
  getKairosSnapshot,
  expandKairosDescendants,
} from "@/lib/spark/kairos-bridge";
import { getUserTimeZone } from "@/lib/time/user-zone";
import { sessionProblem } from "@/modules/spark/engines/catalog";
import type {
  CreateSessionRequest,
  SessionIntensity,
  SessionObjective,
  SessionStatus,
  SparkTopic,
} from "@/modules/spark/types";

const STATUSES: SessionStatus[] = ["active", "completed", "abandoned"];
const OBJECTIVES: SessionObjective[] = ["comprender", "memorizar", "practicar", "preparar_prueba"];
const INTENSITIES: SessionIntensity[] = ["baja", "media", "alta"];

function readStatus(request: NextRequest): SessionStatus | undefined {
  const value = new URL(request.url).searchParams.get("status");
  return STATUSES.find((s) => s === value);
}

export async function POST(request: NextRequest) {
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as CreateSessionRequest;
  const problem = sessionProblem(body);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  const topicIds = [...new Set(body.topic_ids)];

  try {
    const [topics, timeZone] = await Promise.all([getTopicsByIds(db, topicIds), getUserTimeZone()]);
    if (topics.length < topicIds.length) {
      return NextResponse.json({ error: "Ese tema ya no existe. Elige otro." }, { status: 404 });
    }
    const [deadline, selectedNoteIds] = await Promise.all([
      // La fecha apura la sesión solo si la prueba es de lo que se va a entrenar.
      getNextDeadline(db, user.id, timeZone, topics),
      ownNotes(db, user.id, body.selected_note_ids, topics),
    ]);

    const session = await createSession(db, {
      user_id: user.id,
      topic_ids: topicIds,
      selected_note_ids: selectedNoteIds,
      engine: body.engine,
      status: "active",
      persona: body.persona?.trim() || null,
      scenario: body.scenario?.trim() || null,
      objective: OBJECTIVES.find((o) => o === body.objective) ?? null,
      intensity: INTENSITIES.find((i) => i === body.intensity) ?? null,
      score: null,
      feedback: null,
      errors_found: [],
      nearest_deadline: null,
      days_to_deadline: deadline?.days ?? null,
    });
    return NextResponse.json({ session }, { status: 201 });
  } catch (err) {
    console.error("[sessions] no se pudo crear la sesión", { engine: body.engine, err });
    return NextResponse.json(
      { error: "No pude preparar la sesión. Intenta de nuevo." },
      { status: 500 },
    );
  }
}

/** De los apuntes pedidos, los que cuelgan de estos temas en Kairos, subpáginas incluidas. */
async function ownNotes(
  db: Awaited<ReturnType<typeof getSupabaseServerClient>>,
  userId: string,
  requested: string[] | undefined,
  topics: SparkTopic[],
): Promise<string[]> {
  const roots = topics.flatMap((t) => t.source_note_ids ?? []);
  if (!requested?.length || !roots.length) return [];
  const snapshot = await getKairosSnapshot(db, userId);
  const allowed = new Set(snapshot ? expandKairosDescendants(snapshot, roots) : roots);
  return requested.filter((id) => allowed.has(id));
}

export async function GET(request: NextRequest) {
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  const sessions = await getSessions(db, user.id, readStatus(request));
  return NextResponse.json({ sessions });
}

// Borrado en grupo. Con `?status=active` borra solo las abiertas; sin filtro,
// todo el historial. Exige el header `x-confirm: clear-all-sessions` para
// evitar disparos accidentales.
export async function DELETE(request: NextRequest) {
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  const confirm = request.headers.get("x-confirm");
  if (confirm !== "clear-all-sessions") {
    return NextResponse.json(
      { error: "Falta header de confirmación" },
      { status: 400 },
    );
  }

  try {
    const removed = await deleteSessions(db, user.id, readStatus(request));
    return NextResponse.json({ ok: true, removed });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error desconocido" },
      { status: 400 },
    );
  }
}
