import { countWords, words } from "@/lib/spark/recall";

import { MATERIAL_LIMIT, splitMaterial, spreadMaterial } from "@/modules/spark/material";

/** Unos dos párrafos: lo que suele ocupar una idea con su contexto. */
const PASSAGE = 1200;

/**
 * Lo que dicen los apuntes sobre una pregunta, en su orden. Si la pregunta no
 * los toca, un poco de todo.
 */
export function findMaterial(
  notes: string | null,
  question: string,
  limit = MATERIAL_LIMIT,
): string | null {
  const clean = notes?.trim();
  if (!clean) return null;
  if (clean.length <= limit) return clean;

  const passages = splitMaterial(clean, PASSAGE);
  const said = passages.map(words);
  const times = countWords(said);
  const asked = words(question);
  // Una palabra que está en pocos pasajes dice más que una que está en todos.
  const weights = said.map((own) =>
    asked.reduce((sum, w) => sum + (own.includes(w) ? Math.log(1 + passages.length / times.get(w)!) : 0), 0),
  );
  // Lo que rodea a un buen pasaje suele completar la idea.
  const worth = weights.map((own, i) =>
    Math.max(own, (weights[i - 1] ?? 0) / 2, (weights[i + 1] ?? 0) / 2),
  );

  let left = limit;
  const chosen = passages
    .map((_, index) => index)
    .filter((index) => worth[index] > 0)
    .sort((a, b) => worth[b] - worth[a])
    .filter((index) => {
      const fits = passages[index].length + 10 <= left;
      if (fits) left -= passages[index].length + 10;
      return fits;
    })
    .sort((a, b) => a - b);
  if (!chosen.length) return spreadMaterial(clean, limit);

  return chosen
    .map((index, i) => (i && chosen[i - 1] !== index - 1 ? `[…]\n\n${passages[index]}` : passages[index]))
    .join("\n\n");
}
