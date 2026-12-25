import { NextResponse, type NextRequest } from "next/server";

import { clozeFeedback } from "@/lib/spark/cloze";
import { saveLearningOutcome } from "@/lib/spark/outcome";
import {
  appendTurn,
  getMasteryStates,
  getNextTurnIndex,
  getSession,
  getTopicsByIds,
} from "@/lib/spark/queries";
import { ideaCard, readIdeas, recallFeedback, recallScore } from "@/lib/spark/recall";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { MAX_ANSWER_CHARS } from "@/modules/spark/conversation";
import type { LearningEngine } from "@/modules/spark/types";

type RouteContext = { params: Promise<{ id: string }> };

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Los métodos que se resuelven con los apuntes, sin Nova. */
const BY_MEMORY: LearningEngine[] = ["recall", "cloze"];

/** La sesión de quien la pide, o por qué no se puede usar. */
async function ownSession({ params }: RouteContext) {
  const { id } = await params;
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return fail("Tu sesión expiró. Vuelve a entrar.", 401);

  const session = await getSession(db, id);
  if (!session || session.user_id !== user.id || !BY_MEMORY.includes(session.engine)) {
    return fail("Sesión no encontrada", 404);
  }
  return { db, user, session };
}

/** De memoria: guarda lo que la persona recordó. Si se va, al volver sigue ahí. */
export async function PUT(request: NextRequest, context: RouteContext) {
  const own = await ownSession(context);
  if (own instanceof NextResponse) return own;
  const { db, session } = own;
  if (session.status !== "active") return fail("Esta sesión ya terminó.", 409);

  const body = (await request.json().catch(() => ({}))) as { text?: string };
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) return fail("Escribe lo que recuerdas antes de comparar.", 400);
  if (text.length > MAX_ANSWER_CHARS) {
    return fail("Es demasiado largo. Resúmelo un poco y vuelve a intentarlo.", 400);
  }

  try {
    await appendTurn(db, {
      session_id: session.id,
      role: "user",
      content: text,
      payload: null,
      turn_index: await getNextTurnIndex(db, session.id),
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[recall] no se pudo guardar el texto", { sessionId: session.id, err });
    return fail("No pude guardar lo que escribiste. Intenta de nuevo.", 500);
  }
}

/** Cierra la sesión: la nota son las ideas que salieron; las que no, tarjetas. */
export async function POST(request: NextRequest, context: RouteContext) {
  const own = await ownSession(context);
  if (own instanceof NextResponse) return own;
  const { db, user, session } = own;
  // Ya estaba cerrada (dos pestañas, doble toque): el resultado existe.
  if (session.status === "completed") return NextResponse.json({ ok: true });

  const body = (await request.json().catch(() => ({}))) as { ideas?: unknown };
  const ideas = readIdeas(body.ideas);
  if (!ideas) return fail("No pude leer tu comparación. Recarga la página e intenta de nuevo.", 400);

  try {
    const [topics, mastery] = await Promise.all([
      getTopicsByIds(db, session.topic_ids),
      getMasteryStates(db, user.id, session.topic_ids),
    ]);
    const title = topics[0]?.title ?? "";
    await saveLearningOutcome(db, user.id, {
      session,
      topics,
      mastery,
      result: {
        type: "score",
        score: recallScore(ideas),
        breakdown: [],
        feedback: session.engine === "cloze" ? clozeFeedback(ideas) : recallFeedback(ideas),
        ideas,
      },
      errors: [],
      cards: ideas
        .filter((idea) => !idea.remembered)
        .map((idea) => ({ hint: null, ...ideaCard(idea.text, title), topic: title })),
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[recall] no se pudo guardar el resultado", { sessionId: session.id, err });
    return fail("No pude guardar tu resultado. Intenta de nuevo.", 500);
  }
}
