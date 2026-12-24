import { extractJsonPayload } from "@/lib/streaming/sse";

import { FAST_MODEL, getClaudeClient, readText } from "./claude";

const PROMPT = `Recibes los apuntes de un estudiante. Ponles nombre para que los reconozca en una lista.

- title: de 2 a 7 palabras, específico, sin punto final («Causas de la Primera Guerra Mundial», no «Apuntes de Historia»).
- category: la materia, en una o dos palabras («Historia», «Biología»).

Usa el idioma de los apuntes. Responde solo con un bloque JSON:

\`\`\`json
{ "title": "...", "category": "..." }
\`\`\``;

/** Nombra unos apuntes sin título. Si la IA falla, usa sus primeras palabras. */
export async function nameTopic(
  notes: string,
): Promise<{ title: string; category: string | null }> {
  try {
    const response = await getClaudeClient().messages.create({
      model: FAST_MODEL,
      max_tokens: 150,
      system: PROMPT,
      messages: [{ role: "user", content: notes.slice(0, 4000) }],
    });
    const parsed = extractJsonPayload<{ title?: string; category?: string }>(readText(response));
    if (parsed?.title?.trim()) {
      return { title: parsed.title.trim(), category: parsed.category?.trim() || null };
    }
  } catch (err) {
    console.error("[name-topic]", err);
  }
  return { title: firstWords(notes), category: null };
}

export function firstWords(notes: string, count = 7): string {
  const words = notes.trim().split(/\s+/);
  return words.slice(0, count).join(" ") + (words.length > count ? "…" : "");
}
