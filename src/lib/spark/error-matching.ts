// Decide si un error recién detectado es el mismo que uno ya guardado. La IA
// nunca redacta dos veces igual, así que se comparan las palabras con peso.

const STOPWORDS = new Set(
  "a al algo como con cuando cual de del desde donde el ella ellos en entre es esa ese eso esta este esto ha hay la las le lo los mas no o para pero por porque que se sin sobre son su sus un una uno y ya".split(" "),
);

function keywords(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w))
    // Sin la terminación, «confunde» y «confundir» cuentan como la misma.
    .map((w) => (w.length > 6 ? w.slice(0, 6) : w));
  return new Set(words);
}

/** Parecido entre dos textos: 0 (nada en común) a 1 (mismas palabras). */
export function similarity(a: string, b: string): number {
  const setA = keywords(a);
  const setB = keywords(b);
  if (!setA.size || !setB.size) return 0;
  let shared = 0;
  for (const word of setA) if (setB.has(word)) shared += 1;
  return shared / (setA.size + setB.size - shared);
}

const SAME_ERROR = 0.55;

export function findSimilarError<T extends { description: string }>(
  description: string,
  known: T[],
): T | null {
  let best: T | null = null;
  let bestScore = SAME_ERROR;
  for (const item of known) {
    const score = similarity(description, item.description);
    if (score >= bestScore) {
      best = item;
      bestScore = score;
    }
  }
  return best;
}
