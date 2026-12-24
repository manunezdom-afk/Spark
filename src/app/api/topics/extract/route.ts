import { NextResponse, type NextRequest } from "next/server";
import { FAST_MODEL, friendlyAIError, getClaudeClient, readText } from "@/lib/ai/claude";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit, incrementRateLimit } from "@/lib/spark/queries";
import { extractJsonPayload } from "@/lib/streaming/sse";

/** Suficiente para un capítulo; más allá, la lista de conceptos no mejora. */
const MAX_CHARS = 24000;

const EXTRACTOR_PROMPT = `Eres un extractor de conceptos atómicos para una herramienta de aprendizaje activo.

Recibes un texto en cualquier idioma. Tu tarea es identificar los conceptos atómicos más relevantes —no más de 10— que un estudiante debería poder explicar sin mirar el material.

Para cada concepto devuelve:
- title: nombre corto del concepto (3-7 palabras, sin punto final)
- summary: explicación de 1-2 oraciones, en español neutro con "tú", sin reformular literalmente el texto
- category: una categoría general ("Historia", "Marketing", "Programación", "Cálculo"…)
- tags: 2-4 etiquetas en minúscula, sin tildes ni espacios, separadas por palabra-individual

Reglas:
- No incluyas conceptos triviales o demasiado generales.
- No inventes información que no está en el texto.
- No agregues explicación fuera del JSON.

Responde EXCLUSIVAMENTE con un bloque JSON con esta forma:

\`\`\`json
{
  "topics": [
    { "title": "...", "summary": "...", "category": "...", "tags": ["...","..."] }
  ]
}
\`\`\``;

type ExtractedTopic = {
  title: string;
  summary: string;
  category: string;
  tags: string[];
};

export async function POST(request: NextRequest) {
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { text } = (await request.json()) as { text?: string };
  if (!text || text.trim().length < 50) {
    return NextResponse.json({ error: "Necesito al menos 50 caracteres de contexto." }, { status: 400 });
  }

  const rate = await checkRateLimit(db, user.id);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Límite diario de IA alcanzado." }, { status: 429 });
  }

  try {
    const response = await getClaudeClient().messages.create({
      model: FAST_MODEL,
      max_tokens: 2500,
      system: EXTRACTOR_PROMPT,
      messages: [{ role: "user", content: text.trim().slice(0, MAX_CHARS) }],
    });
    await incrementRateLimit(db, user.id);

    const parsed = extractJsonPayload<{ topics?: Partial<ExtractedTopic>[] }>(readText(response));
    const topics = (parsed?.topics ?? []).flatMap((t) =>
      t.title?.trim()
        ? [{
            title: t.title.trim(),
            summary: t.summary?.trim() ?? "",
            category: t.category?.trim() ?? "",
            tags: Array.isArray(t.tags) ? t.tags.filter((tag) => typeof tag === "string") : [],
          }]
        : [],
    );
    if (!topics.length) {
      return NextResponse.json(
        { error: "No encontré conceptos claros en ese texto. Prueba con un fragmento más completo." },
        { status: 422 },
      );
    }
    return NextResponse.json({ topics: topics.slice(0, 10) });
  } catch (err) {
    console.error("[topics/extract]", err);
    return NextResponse.json({ error: friendlyAIError(err) }, { status: 502 });
  }
}
