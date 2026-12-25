import type { Block } from "./blocks";

/** Encabezados que no dicen de qué trata un apunte. */
const NOT_A_TOPIC = new RegExp(
  `^(?:${[
    // La institución o los datos de quien lo hizo.
    "(?:universidad|colegio|liceo|instituto|facultad|escuela|departamento|ministerio)\\b.*",
    "(?:profesora?|docente|asignatura|curso|nombre|alumn[oa]|estudiante|fecha)\\s*:.*",
    // «Capítulo 3», «Unidad II», «12».
    "(?:cap[ií]tulo|unidad|clase|tema|lecci[oó]n|gu[ií]a|m[oó]dulo|parte|sesi[oó]n|semana|anexo)\\s*(?:n[.°º]*\\s*)?(?:\\d+|[ivxlc]+)?[.:]?",
    "[\\d\\s.]+",
    // «1. Qué es» es una sección. «3. La célula» puede ser un capítulo.
    "1(?:\\.\\d+)*[.)]?\\s.*",
    "[ií]ndice|contenidos?|tabla de contenidos?|introducci[oó]n|resumen|objetivos?|abstract|bibliograf[ií]a",
  ].join("|")})$`,
  "i",
);

const NUMBERING = /^\d{1,2}(?:\.\d{1,2})*[.)]\s+/;

/** Nombres de archivo que no dicen nada: «scan0012», «documento (3)», «IMG_2231». */
const NOT_A_NAME =
  /^(?:scan(?:ned)?|escaneo|escaneado|documentos?|document|docs?|img|image|imagen|foto|untitled|sin t[ií]tulo|archivo|file|whatsapp.*|captura.*|screenshot.*|nuevo.*|microsoft word.*|presentaci[oó]n|presentation|apuntes?|materia|resumen|gu[ií]a|clase|tema|cap[ií]tulo|unidad|texto|pdf|notas?|notes?|download|descarga)[\s\d.,-]*$/i;

/**
 * Cómo se llama el tema de un archivo: el título con que empieza o, si no lo
 * tiene, el nombre del archivo. Vacío si ninguno dice nada.
 */
export function topicName(fileName: string, blocks: Block[]): string {
  const headings = blocks.slice(0, 4).filter((b) => b.kind === "heading" && !NOT_A_TOPIC.test(b.text));
  const [title] = headings
    .map((b) => b.text.replace(NUMBERING, "").replace(/[.:]$/, ""))
    .filter((text) => text.length <= 90 && !NOT_A_TOPIC.test(text));
  return title ?? fromFileName(fileName);
}

function fromFileName(fileName: string): string {
  const base = fileName.normalize("NFC").replace(/\.[^.]+$/, "").replace(/\s*\(\d+\)$/, "").trim();
  // Sin espacios, los guiones separan palabras: «oferta-y-demanda».
  const clean = (/\s/.test(base) ? base : base.replace(/[-+]|%20/g, " "))
    .replace(/_/g, " ")
    .replace(/(\S)(?:\s+(?:copia|copy|final|definitiv[oa]|v\d+))+(?=\s|$)/gi, "$1")
    .replace(/\s+/g, " ")
    .replace(/[\s.,-]+$/, "")
    .trim();
  // Un código como «a81f0c2e9b» tampoco es un nombre.
  const isCode = clean.split(" ").some((word) => word.length > 9 && /\d.*\p{L}.*\d|\p{L}.*\d.*\p{L}/u.test(word));
  if (!/\p{L}{3}/u.test(clean) || isCode || NOT_A_NAME.test(clean)) return "";
  return (clean[0].toUpperCase() + clean.slice(1)).slice(0, 90);
}
