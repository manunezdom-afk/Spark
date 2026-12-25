// Comparar: revisar los casos que propone Nova, armar lo que la persona
// decidió en cada uno y volver a leerlo. Todo puro, para poder probarlo.

import { plainText } from "@/lib/utils/text";

import type { ContrastCase, ContrastPayload } from "./types";

export type Side = ContrastCase["answer"];

/** Los casos que promete el método. */
export const CONTRAST_CASES = 6;
/** Con menos no se alcanza a ver qué separa a las dos ideas. */
const MIN_CASES = 4;

export const conceptOf = (payload: ContrastPayload, side: Side): string =>
  side === "a" ? payload.concept_a : payload.concept_b;

/** Hay suficientes y son de las dos: si no, no hay nada que distinguir. */
const isPlayable = (cases: ContrastCase[]) =>
  cases.length >= MIN_CASES &&
  cases.some((c) => c.answer === "a") &&
  cases.some((c) => c.answer === "b");

/** Los casos listos para mostrar; null si no sirven para comparar. */
export function usableContrast(payload: ContrastPayload): ContrastPayload | null {
  const concept_a = payload.concept_a.trim();
  const concept_b = payload.concept_b.trim();
  const names = [plainText(concept_a), plainText(concept_b)];
  if (!names[0] || !names[1] || names[0] === names[1]) return null;

  const all = payload.cases
    .map((c) => ({ ...c, text: c.text.trim(), why: c.why.trim() }))
    .filter((c) => c.text && c.why);
  // Un caso que nombra la idea regala la respuesta: fuera, si quedan bastantes.
  const blind = all.filter(
    (c) => !names.some((name) => ` ${plainText(c.text)} `.includes(` ${name} `)),
  );
  const cases = isPlayable(blind) ? blind : all;
  return isPlayable(cases) ? { ...payload, concept_a, concept_b, cases } : null;
}

// ── Lo que decidió ───────────────────────────────────────────

export interface ContrastReport {
  picks: Side[];
  /** La diferencia, con sus palabras. */
  difference: string;
}

export function buildContrastReport(payload: ContrastPayload, report: ContrastReport): string {
  const lines = payload.cases.map(({ answer }, i) => {
    const pick = report.picks[i];
    const result = pick === answer ? "bien" : `era «${conceptOf(payload, answer)}»`;
    return `• Caso ${i + 1}: elegí «${conceptOf(payload, pick)}», ${result}`;
  });
  return `Lo que decidí:\n${lines.join("\n")}\n\nLa diferencia, con mis palabras:\n${report.difference.trim()}`;
}

/** Recupera lo enviado al volver a entrar en la sesión. */
export function parseContrastReport(text: string, payload: ContrastPayload): ContrastReport {
  const [decided, ...rest] = text.split("\n\nLa diferencia, con mis palabras:\n");
  const picks = payload.cases.map(({ answer }, i): Side => {
    const line = decided.split("\n").find((l) => l.startsWith(`• Caso ${i + 1}:`));
    if (!line) return answer;
    return line.startsWith(`• Caso ${i + 1}: elegí «${payload.concept_a}»`) ? "a" : "b";
  });
  return { picks, difference: rest.join("\n\n").trim() };
}

export const countRight = (payload: ContrastPayload, picks: Side[]): number =>
  picks.filter((pick, i) => pick === payload.cases[i]?.answer).length;
