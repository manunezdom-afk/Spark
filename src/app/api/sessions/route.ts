import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  createSession,
  deleteSessions,
  EngineNotEnabledError,
  getSessions,
  getUserContext,
  getTopicsByIds,
  getMasteryStates,
  getErrorPatterns,
  getNextDeadline,
} from "@/lib/spark/queries";
import {
  getKairosSnapshot,
  expandKairosDescendants,
} from "@/lib/spark/kairos-bridge";
import { emptyUserContext } from "@/lib/spark/user-context";
import { getUserTimeZone } from "@/lib/time/user-zone";
import { buildEngineConfig } from "@/modules/spark/engines";
import type {
  CreateSessionRequest,
  EngineContext,
  LearningEngine,
  SessionStatus,
} from "@/modules/spark/types";

const STATUSES: SessionStatus[] = ["active", "completed", "abandoned"];

function readStatus(request: NextRequest): SessionStatus | undefined {
  const value = new URL(request.url).searchParams.get("status");
  return STATUSES.find((s) => s === value);
}

export async function POST(request: NextRequest) {
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  const body = (await request.json()) as CreateSessionRequest;
  if (!body.engine || !body.topic_ids?.length) {
    return NextResponse.json(
      { error: "engine y topic_ids son requeridos" },
      { status: 400 }
    );
  }

  const VALID_OBJECTIVES = new Set([
    "comprender",
    "memorizar",
    "practicar",
    "preparar_prueba",
  ]);
  const VALID_INTENSITIES = new Set(["baja", "media", "alta"]);
  const objective =
    body.objective && VALID_OBJECTIVES.has(body.objective) ? body.objective : null;
  const intensity =
    body.intensity && VALID_INTENSITIES.has(body.intensity) ? body.intensity : null;

  try {
    const [userCtx, topics, mastery, errors, timeZone] = await Promise.all([
      getUserContext(db, user.id),
      getTopicsByIds(db, body.topic_ids),
      getMasteryStates(db, user.id, body.topic_ids),
      getErrorPatterns(db, user.id, body.topic_ids),
      getUserTimeZone(),
    ]);
    // La fecha apura la sesión solo si la prueba es de lo que se va a entrenar.
    const daysToDeadline = (await getNextDeadline(db, user.id, timeZone, topics))?.days ?? null;

    const ctx: EngineContext = {
      user: userCtx ?? emptyUserContext(user.id),
      topics,
      mastery,
      error_patterns: errors,
      days_to_deadline: daysToDeadline,
      prior_turns: [],
    };

    buildEngineConfig(
      { engine: body.engine, topic_ids: body.topic_ids, persona: body.persona },
      ctx
    );

    // Validate selected_note_ids: the user can pick a top-level apunte
    // OR any sub-page of those apuntes. We expand the topic roots
    // through the Kairos parent/child graph so a sub-page id is still
    // accepted; anything outside that closed set is dropped silently.
    const requestedSelected = body.selected_note_ids ?? [];
    let safeSelected: string[] = [];
    if (requestedSelected.length) {
      const roots = topics.flatMap((t) => t.source_note_ids ?? []);
      let universe = new Set(roots);
      if (roots.length) {
        const snapshot = await getKairosSnapshot(db, user.id);
        if (snapshot) {
          universe = new Set(expandKairosDescendants(snapshot, roots));
        }
      }
      safeSelected = requestedSelected.filter((id) => universe.has(id));
    }

    const create = (engine: LearningEngine) =>
      createSession(db, {
        user_id: user.id,
        topic_ids: body.topic_ids,
        selected_note_ids: safeSelected,
        engine,
        status: "active",
        persona: body.persona ?? null,
        scenario: body.scenario ?? null,
        objective,
        intensity,
        score: null,
        feedback: null,
        errors_found: [],
        nearest_deadline: null,
        days_to_deadline: daysToDeadline,
      });
    // El Método Feynman necesita la migración 20261224000001. Mientras no esté
    // aplicada, se entrena el mismo tema con Preguntas guiadas en vez de fallar.
    const session = await create(body.engine).catch((err: unknown) => {
      if (body.engine === "feynman" && err instanceof EngineNotEnabledError) {
        return create("socratic");
      }
      throw err;
    });

    return NextResponse.json({ session }, { status: 201 });
  } catch (err) {
    console.error("[sessions] no se pudo crear la sesión", { engine: body.engine, err });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "No pude crear la sesión." },
      { status: err instanceof EngineNotEnabledError ? 503 : 400 }
    );
  }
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
