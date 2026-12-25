import { type NextRequest, NextResponse } from "next/server";
import type Anthropic from "@anthropic-ai/sdk";
import { COACH_MODEL, friendlyAIError, getClaudeClient, readText, UserFacingError } from "@/lib/ai/claude";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  getSession,
  getSessionTurns,
  appendTurn,
  getNextTurnIndex,
  getUserContext,
  getMasteryStates,
  getErrorPatterns,
  getAiUsage,
  spendAiUse,
} from "@/lib/spark/queries";
import { limitMessage, lowUsageWarning } from "@/lib/spark/limits";
import { isTest } from "@/lib/spark/study-plan";
import { emptyUserContext } from "@/lib/spark/user-context";
import { buildKairosContext } from "@/lib/spark/kairos-bridge";
import { getSessionTopics } from "@/lib/spark/session-topics";
import { sseStream, extractJsonPayload, stripJsonBlock, type SSEEvent } from "@/lib/streaming/sse";
import { buildMasterSystemPrompt } from "@/modules/spark/prompts/master-system";
import { buildPayloadRepairRequest } from "@/modules/spark/prompts/payload-formats";
import { buildConversation, MAX_ANSWER_CHARS, planMessage } from "@/modules/spark/conversation";
import { usesNova } from "@/modules/spark/engines/catalog";
import {
  currentStep,
  expectsPayload,
  fitToStep,
  isOneShot,
  needsRepair,
  stepNote,
} from "@/modules/spark/steps";
import { validatePayloadForEngine } from "@/modules/spark/types/payload-guards";
import type {
  EngineContext,
  SendMessageRequest,
  SparkSessionTurn,
  TurnPayload,
} from "@/modules/spark/types";

type RouteContext = { params: Promise<{ id: string }> };

const MAX_TOKENS = 4096;

export async function POST(request: NextRequest, { params }: RouteContext) {
  const { id: sessionId } = await params;
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as SendMessageRequest;
  const content = body.content?.trim() ?? "";
  if (!content && body.retry !== true) {
    return NextResponse.json({ error: "Escribe algo antes de enviar." }, { status: 400 });
  }
  if (content.length > MAX_ANSWER_CHARS) {
    return NextResponse.json(
      { error: "Tu respuesta es demasiado larga. Resúmela un poco y vuelve a enviarla." },
      { status: 400 },
    );
  }

  const session = await getSession(db, sessionId);
  if (!session || session.user_id !== user.id) {
    return NextResponse.json({ error: "Sesión no encontrada" }, { status: 404 });
  }
  if (session.status !== "active") {
    return NextResponse.json({ error: "La sesión ya finalizó" }, { status: 409 });
  }
  // Las pruebas y los métodos sin Nova tienen sus propias rutas.
  if (isTest(session.engine) || !usesNova(session.engine)) {
    return NextResponse.json({ error: "Esta sesión no se responde aquí." }, { status: 400 });
  }

  const priorTurns = await getSessionTurns(db, sessionId);
  const plan = planMessage(body, priorTurns);
  if (plan === "sync") {
    return sseStream(async (push, close) => {
      pushSaved(push, priorTurns);
      close();
    });
  }

  const usage = await getAiUsage(db, user);
  if (!usage.left) return NextResponse.json({ error: limitMessage(usage) }, { status: 429 });

  const [userCtx, topics, mastery, errors] = await Promise.all([
    getUserContext(db, user.id),
    getSessionTopics(db, session),
    getMasteryStates(db, user.id, session.topic_ids),
    getErrorPatterns(db, user.id, session.topic_ids),
  ]);

  const ctx: EngineContext = {
    user: userCtx ?? emptyUserContext(user.id),
    topics,
    mastery,
    error_patterns: errors,
    days_to_deadline: session.days_to_deadline,
    prior_turns: priorTurns,
    objective: session.objective,
    intensity: session.intensity,
    persona: session.persona,
    scenario: session.scenario,
  };

  // Notas de Kairos. Si el usuario eligió apuntes concretos, la sesión se
  // limita a ellos; si no, usa todos los que tenga vinculados el tema.
  const usingSubset = (session.selected_note_ids?.length ?? 0) > 0;
  const noteIds = usingSubset
    ? session.selected_note_ids
    : topics.flatMap((t) => t.source_note_ids ?? []);
  let kairosContext: string | null = null;
  let kairosFailed = false;
  if (noteIds.length) {
    try {
      kairosContext = await buildKairosContext(db, user.id, noteIds);
    } catch (kairosErr) {
      console.error("[message] no se pudieron leer los apuntes de Kairos", { sessionId, kairosErr });
      kairosFailed = true;
    }
  }

  const scopeInstruction = usingSubset
    ? `\n\n# ALCANCE DE ESTUDIO\n\nEl estudiante eligió enfocarse en un subconjunto de su material (ver "Notas de Kairos del estudiante" más abajo). NO uses información del resto de la materia. Si algo se sale del alcance, redirige con amabilidad al material elegido.`
    : "";

  const systemPrompt =
    buildMasterSystemPrompt(session.engine, ctx) +
    scopeInstruction +
    (kairosContext ? `\n\n${kairosContext}` : "");

  let userTurn: SparkSessionTurn | null = null;
  if (plan === "save") {
    try {
      userTurn = await appendTurn(db, {
        session_id: sessionId,
        role: "user",
        content,
        payload: null,
        turn_index: await getNextTurnIndex(db, sessionId),
      });
    } catch (err) {
      console.error("[message] no se pudo guardar la respuesta del usuario", { sessionId, err });
      return NextResponse.json(
        { error: "No pude guardar tu respuesta. Intenta de nuevo." },
        { status: 500 },
      );
    }
  }

  const history = userTurn ? [...priorTurns, userTurn] : priorTurns;
  const { engine } = session;
  const step = currentStep(engine, history);
  const note = stepNote(engine, step);
  const messages = buildConversation(history, note);
  const readPayload = (text: string) =>
    fitToStep(
      validatePayloadForEngine(engine, extractJsonPayload<TurnPayload>(text)),
      step,
      history,
    );

  // Las instrucciones no cambian durante la sesión: guardarlas en caché
  // abarata y acelera cada turno después del primero.
  const system: Anthropic.TextBlockParam[] = [
    { type: "text", text: systemPrompt, cache_control: { type: "ephemeral" } },
  ];

  return sseStream(async (push, close, signal) => {
    if (userTurn) push({ event: "user-turn", data: userTurn });
    else if (priorTurns.length) push({ event: "turns", data: priorTurns });

    if (kairosFailed) {
      push({
        event: "warning",
        data: {
          message:
            "Nova no pudo leer tus apuntes de Kairos esta vez. La sesión sigue, pero sin ese material.",
        },
      });
    }

    const client = getClaudeClient();
    let accumulated = "";
    let quotaCharged = false;

    try {
      const stream = client.messages.stream(
        { model: COACH_MODEL, max_tokens: MAX_TOKENS, system, messages },
        { signal },
      );

      for await (const event of stream) {
        if (event.type !== "content_block_delta" || event.delta.type !== "text_delta") continue;
        if (!quotaCharged) {
          quotaCharged = true;
          const warning = lowUsageWarning(await spendAiUse(db, user));
          if (warning) push({ event: "warning", data: { message: warning } });
        }
        accumulated += event.delta.text;
        push({ event: "text-delta", data: { chunk: event.delta.text } });
      }

      let payload = readPayload(accumulated);

      // La pantalla se dibuja con el bloque estructurado. Si no llegó, llegó
      // roto o es de otro paso, se pide solo ese bloque una vez más.
      if (needsRepair(engine, step, payload)) {
        const repaired = await client.messages.create(
          {
            model: COACH_MODEL,
            max_tokens: MAX_TOKENS,
            system,
            messages: [
              ...messages,
              { role: "assistant", content: accumulated.trim() || "(respuesta vacía)" },
              { role: "user", content: buildPayloadRepairRequest(engine, note) },
            ],
          },
          { signal },
        );
        payload = readPayload(readText(repaired)) ?? payload;
      }

      const displayText = stripJsonBlock(accumulated);
      // Los demás métodos se defienden solo con el texto; Cazar errores y
      // Comparar, sin el bloque, no tienen nada que mostrar.
      const unusable = isOneShot(engine) && expectsPayload(engine, step);
      if (!payload && (unusable || !displayText)) {
        throw new UserFacingError("La respuesta de Nova llegó incompleta. Intenta de nuevo.");
      }

      // Mientras Nova respondía, la sesión pudo avanzar por otro lado (se salió
      // y se volvió a entrar): vale la respuesta que ya se guardó, no dos.
      const turnIndex = await getNextTurnIndex(db, sessionId);
      if (turnIndex !== (history.at(-1)?.turn_index ?? -1) + 1) {
        pushSaved(push, await getSessionTurns(db, sessionId));
        close();
        return;
      }

      const assistantTurn = await appendTurn(db, {
        session_id: sessionId,
        role: "assistant",
        content: displayText,
        payload,
        turn_index: turnIndex,
      });

      if (payload) push({ event: "payload", data: payload });
      push({ event: "done", data: { turn: assistantTurn } });
      close();
    } catch (err) {
      // El usuario se fue: no queda nadie a quien avisar. Al volver, la
      // pantalla pide de nuevo la respuesta que quedó pendiente.
      if (signal.aborted) {
        close();
        return;
      }
      // Una respuesta a medias no se guarda: rompería la pantalla del método.
      // El mensaje del usuario ya está a salvo y «Reintentar» lo reutiliza.
      console.error("[message] falló la respuesta de Nova", { sessionId, err });
      push({ event: "error", data: { message: friendlyAIError(err) } });
      close();
    }
  });
}

/** Pone al día una pantalla atrasada con lo que ya está guardado. */
function pushSaved(push: (event: SSEEvent) => void, turns: SparkSessionTurn[]) {
  push({ event: "turns", data: turns });
  push({ event: "done", data: { turn: turns.at(-1) } });
}
