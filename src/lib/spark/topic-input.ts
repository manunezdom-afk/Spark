/** Hasta aquí es el nombre de un tema; más largo, son apuntes. */
const TITLE_MAX = 90;

export interface TopicInput {
  /** Vacío cuando solo hay apuntes: el servidor le pone nombre. */
  title: string;
  /** Los apuntes completos, si los hay. */
  summary: string | null;
}

/**
 * Lee lo que alguien escribe o pega para estudiar. Una línea corta es el
 * nombre del tema; con más texto, la primera línea corta es el título y todo
 * lo pegado queda como apuntes.
 */
export function readTopicInput(raw: string): TopicInput {
  const text = raw.trim();
  const [first = "", ...rest] = text.split("\n");
  const heading = first.replace(/^#+\s*/, "").replace(/[.:]\s*$/, "").trim();
  if (heading.length > TITLE_MAX) return { title: "", summary: text };
  return { title: heading, summary: rest.join("").trim() ? text : null };
}
