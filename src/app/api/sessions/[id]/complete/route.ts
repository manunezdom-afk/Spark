import { type NextRequest, NextResponse } from "next/server";
import { COACH_MODEL, friendlyAIError, getClaudeClient, readText, UserFacingError } from "@/lib/ai/claude";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  getSession,
  getSessionTurns,
  getUserContext,
  getTopicsByIds,
  getMasteryStates,
  getErrorPatterns,
  checkRateLimit,
  incrementRateLimit,
  appendTurn,
  getNextTurnIndex,
} from "@/lib/spark/queries";
import { saveLearningOutcome } from "@/lib/spark/outcome";
import { emptyUserContext } from "@/lib/spark/user-context";
import { extractJsonPayload } from "@/lib/streaming/sse";
import { isHintRequest } from "@/modules/spark/conversation";
import { buildEvaluatorPrompt, parseEvaluation } from "@/modules/spark/prompts/evaluator";
import type { EngineContext, SessionEvaluation } from "@/modules/spark/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: NextRequest, { params }: RouteContext) {
  const { id: sessionId } = await params;
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });
  }

  const session = await getSession(db, sessionId);
  if (!session || session.user_id !== user.id) {
    return NextResponse.json({ error: "Sesión no encontrada" }, { status: 404 });
  }
  if (session.status !== "active") {
    return NextResponse.json({ error: "La sesión ya finalizó" }, { status: 409 });
  }

  // Se revisa el cupo antes y se descuenta solo si la evaluación salió bien.
  const rate = await checkRateLimit(db, user.id);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Llegaste al límite diario de IA. Tu sesión queda guardada: termínala mañana." },
      { status: 429 },
    );
  }

  const [turns, userCtx, topics, mastery, errors] = await Promise.all([
    getSessionTurns(db, sessionId),
    getUserContext(db, user.id),
    getTopicsByIds(db, session.topic_ids),
    getMasteryStates(db, user.id, session.topic_ids),
    getErrorPatterns(db, user.id, session.topic_ids),
  ]);

  const hasAnswers = turns.some((t) => t.role === "user" && !isHintRequest(t.content));
  if (!hasAnswers) {
    return NextResponse.json(
      { error: "Responde al menos una vez para poder evaluarte." },
      { status: 422 }
    );
  }

  const ctx: EngineContext = {
    user: userCtx ?? emptyUserContext(user.id),
    topics,
    mastery,
    error_patterns: errors,
    days_to_deadline: session.days_to_deadline,
    prior_turns: turns,
  };

  let evaluation: SessionEvaluation;
  try {
    const { system, user: prompt } = buildEvaluatorPrompt(session.engine, ctx, turns);
    const response = await getClaudeClient().messages.create({
      model: COACH_MODEL,
      max_tokens: 3000,
      system,
      messages: [{ role: "user", content: prompt }],
    });
    const parsed = parseEvaluation(extractJsonPayload<unknown>(readText(response)));
    if (!parsed) throw new UserFacingError("No pude calcular tu resultado. Intenta terminar de nuevo.");
    evaluation = parsed;
  } catch (err) {
    console.error("[complete] falló la evaluación", { sessionId, err });
    return NextResponse.json({ error: friendlyAIError(err) }, { status: 502 });
  }
  await incrementRateLimit(db, user.id);

  try {
    // El detalle de la nota va primero: sin él, el resumen quedaría vacío.
    await appendTurn(db, {
      session_id: sessionId,
      role: "assistant",
      content: evaluation.score.feedback,
      payload: evaluation.score,
      turn_index: await getNextTurnIndex(db, sessionId),
    });
    await saveLearningOutcome(db, user.id, {
      session,
      topics,
      mastery,
      score: evaluation.score.score,
      feedback: evaluation.score.feedback,
      errors: evaluation.errors,
      cards: evaluation.cards,
      overcomeIds: evaluation.overcome.flatMap((n) => errors[n - 1]?.id ?? []),
    });
  } catch (err) {
    console.error("[complete] no se pudo guardar el resultado", { sessionId, err });
    return NextResponse.json(
      { error: "No pude guardar tu resultado. Intenta terminar de nuevo." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    score: evaluation.score,
    errors: evaluation.errors,
    cards: evaluation.cards.length,
  });
}
