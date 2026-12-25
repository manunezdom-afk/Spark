/** En minúsculas, sin tildes ni puntuación: para comparar textos entre sí. */
export const plainText = (text: string): string =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * Cierra la **negrita** o la *cursiva* que todavía se está escribiendo, para
 * que los asteriscos no se vean mientras llega el resto.
 */
export function closeMarks(text: string): string {
  const clean = text.replace(/\*+$/, "");
  const line = clean.slice(clean.lastIndexOf("\n") + 1).replace(/^\s*\*\s+/, "");
  const isOpen = (mark: string, within: string) => within.split(mark).length % 2 === 0;
  const italic = isOpen("*", line.replaceAll("**", "")) ? "*" : "";
  return clean + italic + (isOpen("**", line) ? "**" : "");
}

/** «La mitosis» → «de la mitosis»; «El delito» → «del delito». */
export function ofTopic(title: string): string {
  if (/^El\s/.test(title)) return `del ${title.slice(3)}`;
  return `de ${/^(?:La|Los|Las)\s/.test(title) ? title[0].toLowerCase() + title.slice(1) : title}`;
}

/** Las primeras palabras de un texto, para nombrarlo cuando no tiene título. */
export function firstWords(notes: string, count = 7): string {
  const words = notes.trim().split(/\s+/);
  return words.slice(0, count).join(" ") + (words.length > count ? "…" : "");
}
