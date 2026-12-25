import { firstWords } from "@/lib/utils/text";

import { askNovaForJson } from "./nova";
import { object, string } from "./schema";

const PROMPT = `Recibes los apuntes de un estudiante. Ponles nombre para que los reconozca en una lista.

- title: de 2 a 7 palabras, específico, sin punto final («Causas de la Primera Guerra Mundial», no «Apuntes de Historia»).
- category: la materia, en una o dos palabras («Historia», «Biología»).

Usa el idioma de los apuntes.`;

/** Nombra unos apuntes sin título. Si la IA falla, usa sus primeras palabras. */
export async function nameTopic(
  notes: string,
): Promise<{ title: string; category: string | null }> {
  try {
    const parsed = await askNovaForJson<{ title: string; category: string }>({
      system: PROMPT,
      messages: [{ role: "user", content: notes.slice(0, 4000) }],
      maxTokens: 200,
      schema: object({ title: string, category: string }),
    });
    if (parsed?.title.trim()) {
      return { title: parsed.title.trim(), category: parsed.category.trim() || null };
    }
  } catch (err) {
    console.error("[name-topic]", err);
  }
  return { title: firstWords(notes), category: null };
}
