/** Hasta aquí es el nombre de un tema; más largo, son apuntes. */
const TITLE_MAX = 90;

export interface TopicInput {
  /** Vacío cuando solo hay apuntes: el servidor le pone nombre. */
  title: string;
  /** Los apuntes completos, si los hay. */
  summary: string | null;
}

/** Con texto debajo, una primera línea más larga ya es una frase. */
const HEADING_MAX = 60;

/** ¿La primera línea de unos apuntes es su título, y no una frase o una lista? */
function isHeading(line: string): boolean {
  if (line.startsWith("#")) return true;
  return line.length <= HEADING_MAX && !/[.,;]$/.test(line) && !/^([-*•·]|\d+[.)])\s/.test(line);
}

/**
 * Lee lo que alguien escribe o pega para estudiar. Una línea corta es el
 * nombre del tema; con más texto, todo queda como apuntes y la primera línea
 * les da nombre solo si es un título.
 */
export function readTopicInput(raw: string): TopicInput {
  const text = raw.trim();
  const [first = "", ...rest] = text.split("\n");
  const line = first.trim();
  const title = line.replace(/^#+\s*/, "").replace(/[.:]\s*$/, "").trim();
  const hasNotes = Boolean(rest.join("").trim());
  if (title.length > TITLE_MAX || (hasNotes && !isHeading(line))) return { title: "", summary: text };
  return { title, summary: hasNotes ? text : null };
}

/** Lo mismo, con el texto de un archivo. Lo pegado, si hay, va antes. */
export function withNotes({ title, summary }: TopicInput, notes: string | undefined): TopicInput {
  return { title, summary: [summary, notes].filter(Boolean).join("\n\n") || null };
}
