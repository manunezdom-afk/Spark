// Cazar errores: ubicar los errores plantados en el texto, armar la revisión
// del usuario y compararla. Todo puro, para poder probarlo.

import { plainText } from "@/lib/utils/text";

import type { DebuggerError, DebuggerPayload } from "./types";

/** Los errores que promete el método. */
export const HUNT_ERRORS = 3;

/** Con lo que empieza una oración, y nunca el apellido que sigue a una inicial. */
const OPENING =
  /^(?:El|La|Los|Las|Una?|Al|En|Con|Por|Para|Si|Se|Sus?|Cada|Cuando|Durante|Después|Luego|Est[aeo]s?|Así|Además|Amb[ao]s|También|No|Sin|Solo|Tod[ao]s?)\s/;

/**
 * Parte el texto en oraciones. Una inicial («J. Bruner») o un decimal no
 * cierran la oración; una letra al final («la fase S. La mitosis…») sí. Sin
 * «lookbehind»: los iPhone con iOS anterior a 16.4 no lo entienden y la página
 * entera fallaría al cargar.
 */
export function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  const sentences: string[] = [];
  let start = 0;
  for (const match of clean.matchAll(/[.!?…]+["»”)]*\s+(?=[\p{Lu}¿¡"«“(])/gu)) {
    const end = (match.index ?? 0) + match[0].length;
    const sentence = clean.slice(start, end).trim();
    if (/(^|\s)\p{Lu}\.$/u.test(sentence) && !OPENING.test(clean.slice(end))) continue;
    sentences.push(sentence);
    start = end;
  }
  const rest = clean.slice(start).trim();
  if (rest) sentences.push(rest);
  return sentences;
}

/** Palabras compartidas entre la cita del error y la oración: de 0 a 1. */
function overlap(hint: string, sentence: string): number {
  const words = plainText(hint).split(" ").filter((w) => w.length > 3);
  if (!words.length) return 0;
  const target = new Set(plainText(sentence).split(" "));
  return words.filter((w) => target.has(w)).length / words.length;
}

const FUZZY_MATCH = 0.6;

/**
 * Índice de la oración donde está cada error, en el mismo orden que
 * `errors` (null si no se pudo ubicar). Manda la cita literal: la IA a veces
 * cuenta mal las oraciones, pero copia bien la frase.
 */
export function locateErrors(
  sentences: string[],
  errors: DebuggerError[],
): (number | null)[] {
  const locations: (number | null)[] = errors.map(() => null);
  const free = (i: number) => i >= 0 && i < sentences.length && !locations.includes(i);

  // Primero todas las citas literales: una aproximación nunca debe quitarle
  // el lugar a un error que sí se puede ubicar con certeza.
  errors.forEach((error, e) => {
    const quote = plainText(error.position_hint ?? "");
    if (quote.length < 8) return;
    const index = sentences.findIndex((s, i) => free(i) && plainText(s).includes(quote));
    if (index >= 0) locations[e] = index;
  });

  errors.forEach((error, e) => {
    if (locations[e] !== null) return;
    let best = 0;
    let index = -1;
    sentences.forEach((sentence, i) => {
      const score = free(i) ? overlap(error.position_hint ?? "", sentence) : 0;
      if (score >= FUZZY_MATCH && score > best) {
        best = score;
        index = i;
      }
    });
    if (index < 0 && typeof error.sentence_index === "number" && free(error.sentence_index)) {
      index = error.sentence_index;
    }
    if (index >= 0) locations[e] = index;
  });

  return locations;
}

/** La IA a veces se arrepiente a mitad del bloque: «esto es en realidad correcto». */
const TAKEN_BACK =
  /\b(es|está|era) (en realidad |de hecho )?correct[oa]\b|\ben realidad correct[oa]\b|\bno (es|hay|era) (un |ningún )?error\b/i;

/**
 * Deja solo los errores de verdad: los que están en el texto, cada uno en su
 * oración, y dicen algo distinto al corregirlos. Marcar como error una frase
 * correcta enseña mal.
 */
export function keepRealErrors(payload: DebuggerPayload): DebuggerPayload {
  const text = plainText(payload.text_with_errors);
  const locations = locateErrors(splitSentences(payload.text_with_errors), payload.errors);
  return {
    ...payload,
    errors: payload.errors.filter(
      (error, i) =>
        locations[i] !== null &&
        !text.includes(plainText(error.correct_version)) &&
        !TAKEN_BACK.test(error.explanation),
    ),
  };
}

// ── La revisión del usuario ──────────────────────────────────

export interface HuntMark {
  sentence: number;
  reason: string;
}

const NOTHING_FOUND = "No encontré ningún error.";

export function buildHuntReport(sentences: string[], marks: HuntMark[]): string {
  if (!marks.length) return NOTHING_FOUND;
  const lines = [...marks]
    .sort((a, b) => a.sentence - b.sentence)
    .map(({ sentence, reason }) => {
      const why = reason.trim().replace(/\s+/g, " ");
      return `• Oración ${sentence + 1}: «${sentences[sentence]}»${why ? ` — ${why}` : ""}`;
    });
  return `Mi revisión:\n${lines.join("\n")}`;
}

/** Recupera las marcas de una revisión ya enviada (al recargar la página). */
export function parseHuntReport(report: string, sentences: string[]): HuntMark[] {
  const marks: HuntMark[] = [];
  for (const line of report.split("\n")) {
    const current = line.match(/^• Oración (\d+): «.*?»(?: — (.*))?$/);
    if (current) {
      const sentence = Number(current[1]) - 1;
      if (sentences[sentence]) marks.push({ sentence, reason: current[2] ?? "" });
      continue;
    }
    // Formato de las sesiones anteriores: la oración venía citada y cortada.
    const legacy = line.match(/^• Marqué: "(.*?)…?"(?: — (.*))?$/);
    if (legacy) {
      const start = plainText(legacy[1]);
      const sentence = sentences.findIndex((s) => start && plainText(s).startsWith(start));
      if (sentence >= 0) marks.push({ sentence, reason: legacy[2] ?? "" });
    }
  }
  return marks;
}

export type SentenceVerdict = "caught" | "false_alarm" | "missed" | "clean";

export interface HuntResult {
  /** Veredicto de cada oración, en orden. */
  sentences: SentenceVerdict[];
  /** Si cada error fue encontrado, en el orden de `errors`. */
  found: boolean[];
  caught: number;
  missed: number;
  falseAlarms: number;
}

export function gradeHunt(
  sentences: string[],
  errors: DebuggerError[],
  marks: HuntMark[],
): HuntResult {
  const locations = locateErrors(sentences, errors);
  const marked = new Set(marks.map((m) => m.sentence));
  const found = locations.map((i) => i !== null && marked.has(i));
  const verdicts = sentences.map((_, i): SentenceVerdict => {
    const hasError = locations.includes(i);
    if (marked.has(i)) return hasError ? "caught" : "false_alarm";
    return hasError ? "missed" : "clean";
  });
  const caught = found.filter(Boolean).length;
  return {
    sentences: verdicts,
    found,
    caught,
    missed: errors.length - caught,
    falseAlarms: verdicts.filter((v) => v === "false_alarm").length,
  };
}
