import { NextResponse } from "next/server";

import { FAST_MODEL, friendlyAIError, getClaudeClient, readText } from "@/lib/ai/claude";
import { limitMessage } from "@/lib/spark/limits";
import { getAiUsage, getDeckCards, getTopic, insertFlashcards, spendAiUse } from "@/lib/spark/queries";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { extractJsonPayload } from "@/lib/streaming/sse";
import { buildKairosContext } from "@/lib/spark/kairos-bridge";

import { clipMaterial, spreadMaterial } from "@/modules/spark/material";

interface RequestBody {
  topicId?: string;
  rawText?: string;
  count?: number;
}

/** Las que se le muestran a Nova para que no las repita. */
const KNOWN_CARDS = 60;

const SYSTEM = `Eres Nova generando tarjetas de repaso para Spark.

Devuelve EXCLUSIVAMENTE un bloque JSON con esta forma:
\`\`\`json
{
  "cards": [
    { "front": "Pregunta corta y específica", "back": "Respuesta de 1-3 oraciones", "hint": "Pista opcional muy breve" }
  ]
}
\`\`\`

Reglas:
- Cada tarjeta evalúa UN concepto. No mezcles ideas.
- "front" es una pregunta directa, no una frase incompleta.
- "back" es la respuesta mínima suficiente para evaluar comprensión.
- "hint" es opcional. Solo úsalo si la pregunta puede confundirse con otra.
- No incluyas numeración ("Pregunta 1:") ni etiquetas.
- Si te muestro las tarjetas que ya tiene, pregunta por otras ideas.
- Español neutro con "tú".`;

export async function POST(req: Request) {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });

  let body: RequestBody;
  try {
    body = (await req.json()) as RequestBody;
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido." }, { status: 400 });
  }

  if (!body.topicId && !body.rawText) {
    return NextResponse.json(
      { error: "Necesito un tema o un texto para generar tarjetas." },
      { status: 400 },
    );
  }

  const desired = Math.max(3, Math.min(10, body.count ?? 6));

  const usage = await getAiUsage(db, user);
  if (!usage.left) return NextResponse.json({ error: limitMessage(usage) }, { status: 429 });

  const topic = body.topicId ? await getTopic(db, body.topicId) : null;
  if (body.topicId && (!topic || topic.user_id !== user.id)) {
    return NextResponse.json({ error: "Tema no encontrado." }, { status: 404 });
  }

  const rawText = body.rawText?.trim();
  if (rawText && rawText.length < 30) {
    return NextResponse.json(
      { error: "El texto es demasiado corto. Pega al menos un párrafo." },
      { status: 400 },
    );
  }

  const sourceParts: string[] = [];
  if (topic) {
    sourceParts.push(`Tema: ${topic.title}`);
    const material = spreadMaterial(topic.summary);
    if (material) sourceParts.push(`Apuntes: ${material}`);
    if (topic.tags.length) sourceParts.push(`Etiquetas: ${topic.tags.join(", ")}`);
    if (topic.source_note_ids?.length) {
      const kairos = await buildKairosContext(db, user.id, topic.source_note_ids);
      if (kairos) sourceParts.push(kairos);
    }
    const known = (await getDeckCards(db, user.id, topic.id)).slice(0, KNOWN_CARDS);
    if (known.length) {
      sourceParts.push(`Tarjetas que ya tiene:\n${known.map((c) => `- ${c.front}`).join("\n")}`);
    }
  }
  if (rawText) {
    sourceParts.push(`Material:\n${clipMaterial(rawText)}`);
  }

  const userPrompt = [
    `Genera exactamente ${desired} tarjetas de repaso a partir del siguiente material.`,
    "",
    sourceParts.join("\n\n"),
  ].join("\n");

  try {
    const response = await getClaudeClient().messages.create({
      model: FAST_MODEL,
      max_tokens: 2000,
      system: SYSTEM,
      messages: [{ role: "user", content: userPrompt }],
    });

    await spendAiUse(db, user);
    const raw = readText(response);
    const parsed = extractJsonPayload<{
      cards: { front: string; back: string; hint?: string }[];
    }>(raw);

    if (!parsed?.cards?.length) {
      return NextResponse.json(
        { error: "Nova no pudo generar tarjetas válidas. Intenta de nuevo." },
        { status: 502 },
      );
    }

    const trimmed = parsed.cards
      .filter((c) => c.front?.trim() && c.back?.trim())
      .slice(0, desired)
      .map((c) => ({
        front: c.front.trim(),
        back: c.back.trim(),
        hint: c.hint?.trim() || null,
      }));

    if (!trimmed.length) {
      return NextResponse.json(
        { error: "Las tarjetas generadas estaban vacías. Intenta de nuevo." },
        { status: 502 },
      );
    }

    const created = await insertFlashcards(
      db,
      user.id,
      trimmed.map((c) => ({
        topic_id: topic?.id ?? null,
        session_id: null,
        front: c.front,
        back: c.back,
        hint: c.hint,
      })),
    );

    return NextResponse.json({
      created,
      cards: trimmed,
    });
  } catch (err) {
    console.error("[nova/flashcards]", err);
    return NextResponse.json(
      { error: friendlyAIError(err) },
      { status: 502 },
    );
  }
}
