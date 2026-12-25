// «Completar»: los apuntes con huecos. Aquí se elige qué tapar, se revisa lo
// que se escribe y se lleva la cuenta de lo que falta. Todo sin IA.

import { definedTerm, keyWord, type Idea } from "@/lib/spark/recall";
import { plainText } from "@/lib/utils/text";

/** Una idea de los apuntes con lo más importante tapado. */
export interface Blank {
  idea: string;
  answer: string;
  /** La idea en trozos. Lo tapado es la respuesta, y puede repetirse. */
  pieces: { text: string; hidden: boolean }[];
}

/** Más largo que esto no se recuerda palabra por palabra, ni cabe en un teléfono. */
const MAX_TERM_WORDS = 4;
const MAX_TERM_CHARS = 28;

export function makeBlanks(ideas: string[], topicTitle: string): Blank[] {
  const used: string[] = [];
  return ideas.flatMap((idea) => {
    // Dos veces seguidas la misma palabra, la segunda ya se sabe.
    const answer =
      shortTerm(idea, topicTitle) ?? keyWord(idea, topicTitle, used) ?? keyWord(idea, topicTitle);
    if (!answer) return [];
    used.push(answer);
    const pieces = hide(idea, answer);
    // Tiene que quedar algo a la vista de donde sacar la respuesta.
    const seen = pieces.filter((p) => !p.hidden).map((p) => p.text).join(" ");
    return plainText(seen).length >= 8 ? [{ idea, answer, pieces }] : [];
  });
}

/** Si la idea define algo, se pregunta por su nombre. El del tema sería regalado. */
function shortTerm(idea: string, topicTitle: string): string | null {
  const term = definedTerm(idea)?.term;
  if (!term || term.length > MAX_TERM_CHARS || term.split(/\s+/).length > MAX_TERM_WORDS) return null;
  const title = ` ${plainText(topicTitle)} `;
  return title.includes(` ${plainText(term)} `) ? null : term;
}

const LETTER = /[\p{L}\p{N}]/u;

/** Tapa la respuesta en todas partes: repetida o en plural, quedaría a la vista. */
function hide(idea: string, answer: string): Blank["pieces"] {
  const pieces: Blank["pieces"] = [];
  const add = (text: string, hidden: boolean) => text && pieces.push({ text, hidden });
  let from = 0;
  for (const [start, end] of places(idea, answer)) {
    add(idea.slice(from, start), false);
    add(idea.slice(start, end), true);
    from = end;
  }
  add(idea.slice(from), false);
  return pieces;
}

function places(idea: string, answer: string): [number, number][] {
  if (/^[\p{L}\p{N}]+$/u.test(answer)) {
    const wanted = singular(plainText(answer));
    return [...idea.matchAll(/[\p{L}\p{N}]+/gu)]
      .filter(({ 0: word }) => singular(plainText(word)) === wanted)
      .map(({ 0: word, index }) => [index, index + word.length]);
  }
  const found: [number, number][] = [];
  const [text, wanted] = [idea.toLowerCase(), answer.toLowerCase()];
  for (let at = text.indexOf(wanted); at >= 0; at = text.indexOf(wanted, at + wanted.length)) {
    const end = at + wanted.length;
    if (!LETTER.test(text[at - 1] ?? "") && !LETTER.test(text[end] ?? "")) found.push([at, end]);
  }
  return found;
}

// ── Lo que se escribe ────────────────────────────────────────

/** Sin la terminación: «fase» y «fases», o «luz» y «luces», quedan igual. */
const singular = (word: string) =>
  /\d/.test(word) ? word : word.replace(/^(.{3,}?)(?:es|e|s)$/, "$1").replace(/z$/, "c");

const ARTICLE = /^(?:el|la|los|las|un|una|unos|unas) (?=.)/;

const normal = (text: string) => plainText(text).replace(ARTICLE, "").split(" ").map(singular).join(" ");

/** «1.810» y «1810», «12,5» y «12.5»: el mismo número. */
function asNumber(text: string): number | null {
  const clean = text.replace(/[.,](?=\d{3}(?:\D|$))/g, "").replace(",", ".").replace(/\.$/, "");
  return /^\d+(?:\.\d+)?$/.test(clean) ? Number(clean) : null;
}

/** Todas las formas de dar la respuesta: «Adenosín trifosfato (ATP)» también es «ATP». */
function accepted(answer: string): string[] {
  const inside = answer.match(/\(([^)]*\p{L}[^)]*)\)/u)?.[1];
  const outside = answer.replace(/\([^)]*\)/g, " ");
  const names = [answer, outside, inside ?? "", ...outside.split(/\s+(?:o|u)\s+|\s*\/\s*/)];
  // «Rodríguez» basta por «Manuel Rodríguez», y «sustitutos» por «Bienes sustitutos».
  const last = plainText(outside).split(" ").at(-1) ?? "";
  if (last.length >= 4) names.push(last);
  return [...new Set(names.map(normal).filter(Boolean))];
}

export type Check = "right" | "close" | "wrong";

/**
 * Lo escrito contra la respuesta. Un error de una letra no se da por bueno
 * solo («nitrato» no es «nitrito»): se avisa que estuvo cerca y decide quien
 * estudia.
 */
export function checkAnswer(typed: string, answer: string): Check {
  const wanted = asNumber(answer);
  if (wanted !== null) {
    return asNumber(typed.match(/\d[\d.,]*/)?.[0] ?? "") === wanted ? "right" : "wrong";
  }
  const mine = normal(typed);
  if (!mine) return "wrong";
  const names = accepted(answer);
  if (names.includes(mine)) return "right";
  return names.some((name) => name.length > 4 && distance(mine, name) <= (name.length > 7 ? 2 : 1))
    ? "close"
    : "wrong";
}

/** Cuántas letras hay que cambiar para pasar de una palabra a la otra. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** Qué clase de respuesta falta, para no adivinar a ciegas. */
export function missingLabel(answer: string): string {
  if (asNumber(answer) !== null) return "Falta un número";
  const count = plainText(answer.replace(/\([^)]*\)/g, "")).split(" ").length;
  return count === 1 ? "Falta una palabra" : `Faltan ${count} palabras`;
}

/** Un empujón antes de rendirse: cómo empieza. «cl…», «18…», «D… S…». */
export function firstLetters(answer: string): string {
  const names = answer.replace(/\([^)]*\)/g, "").trim().split(/\s+/);
  if (names.length > 1) return names.map((name) => `${name[0]}…`).join(" ");
  return `${names[0].slice(0, names[0].length > 3 ? 2 : 1)}…`;
}

// ── La vuelta ────────────────────────────────────────────────

/** Por dónde va. Las frases se nombran por su lugar en la lista. */
export interface ClozeRun {
  total: number;
  /** Las que ya se intentaron, y si salieron a la primera. */
  first: Record<number, boolean>;
  /** Las que faltan. La primera es la que está en pantalla. */
  queue: number[];
}

export const startRun = (total: number): ClozeRun => ({
  total,
  first: {},
  queue: Array.from({ length: total }, (_, i) => i),
});

/** Recupera una vuelta guardada; null si es de otros apuntes o está rota. */
export function readRun(saved: string, total: number): ClozeRun | null {
  try {
    const run = JSON.parse(saved) as ClozeRun;
    const valid = run.total === total && Array.isArray(run.queue) && typeof run.first === "object";
    return valid && run.queue.every((i) => Number.isInteger(i) && i >= 0 && i < total) ? run : null;
  } catch {
    return null;
  }
}

/** La que salió se va; la que no, vuelve al final. */
export function answerRun(run: ClozeRun, right: boolean): ClozeRun {
  const [current, ...rest] = run.queue;
  return {
    ...run,
    first: current in run.first ? run.first : { ...run.first, [current]: right },
    queue: right ? rest : [...rest, current],
  };
}

/** Quita la que está en pantalla: no era importante y no cuenta para la nota. */
export function dropFromRun(run: ClozeRun): ClozeRun {
  const [current, ...queue] = run.queue;
  const first = { ...run.first };
  delete first[current];
  return { ...run, first, queue };
}

/** Lo que se guarda: cada frase intentada, y si salió a la primera. */
export const runIdeas = (run: ClozeRun, blanks: Blank[]): Idea[] =>
  blanks.flatMap(({ idea }, i) => (i in run.first ? [{ text: idea, remembered: run.first[i] }] : []));

export function clozeFeedback(ideas: Idea[]): string {
  const total = ideas.length;
  const right = ideas.filter((i) => i.remembered).length;
  const missed = total - right;
  if (!missed) {
    return `Completaste las ${total} frases a la primera. Cuando le toque repaso, inténtalo De memoria: sin pistas fija más.`;
  }
  const cards = missed === 1 ? "La que costó ya es una tarjeta" : `Las ${missed} que costaron ya son tarjetas`;
  const start = right
    ? `Completaste ${right} de ${total} frases a la primera.`
    : "A la primera no salió ninguna, y es normal al empezar.";
  return `${start} ${cards}: repásalas hoy y vuelve a completar en un par de días.`;
}
