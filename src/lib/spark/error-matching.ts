// Decide si un error recién detectado es el mismo que uno ya guardado. La IA
// nunca redacta dos veces igual, así que se comparan las palabras con peso.

const STOPWORDS = new Set(
  "a al algo como con cuando cual de del desde donde el ella ellos en entre es esa ese eso esta este esto ha hay la las le lo los mas no o para pero por porque que se sin sobre son su sus un una uno y ya".split(" "),
);

const hasDigit = (word: string) => /\d/.test(word);

function keywords(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => (w.length > 2 || hasDigit(w)) && !STOPWORDS.has(w))
    // Sin la terminación, «confunde» y «confundir» cuentan como la misma.
    .map((w) => (w.length > 6 ? w.slice(0, 6) : w));
  return new Set(words);
}

/** Parecido entre dos textos: 0 (nada en común) a 1 (mismas palabras). */
export function similarity(a: string, b: string): number {
  const setA = keywords(a);
  const setB = keywords(b);
  if (!setA.size || !setB.size) return 0;
  // Códigos distintos son cosas distintas, aunque el resto se escriba igual:
  // «la fase G1» no es «la fase G2».
  const codesA = [...setA].filter(hasDigit);
  const codesB = [...setB].filter(hasDigit);
  if (codesA.length && codesB.length && !codesA.some((code) => setB.has(code))) return 0;
  let shared = 0;
  for (const word of setA) if (setB.has(word)) shared += 1;
  return shared / (setA.size + setB.size - shared);
}

const SAME_ERROR = 0.55;

export type ErrorMatcher = <T extends { description: string }>(
  description: string,
  known: T[],
) => T | null;

/** Para lo que describió la IA: basta con que hable de lo mismo. */
export const findSimilarError: ErrorMatcher = (description, known) => {
  let best = null;
  let bestScore = SAME_ERROR;
  for (const item of known) {
    const score = similarity(description, item.description);
    if (score >= bestScore) {
      best = item;
      bestScore = score;
    }
  }
  return best;
};

const tidy = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ");

/** Para una pregunta de prueba: cambiar una palabra ya es preguntar otra cosa. */
export const findSameQuestion: ErrorMatcher = (description, known) =>
  known.find((item) => tidy(item.description) === tidy(description)) ?? null;
