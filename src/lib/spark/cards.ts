// Tarjetas de repaso: en qué punto está cada una, cómo se agrupan y cuándo
// vuelven. Lógica pura.

import { daysUntil } from "@/lib/time/days";

import type { SparkFlashcard } from "@/modules/spark/types";

/** Lo justo para contar una tarjeta, sin traer su texto. */
export type CardInfo = Pick<
  SparkFlashcard,
  "id" | "topic_id" | "interval_days" | "last_reviewed_at" | "next_review_at"
>;

/** Lo que se escribe en una tarjeta. */
export interface CardText {
  front: string;
  back: string;
  hint?: string | null;
}

export const CARD_LIMITS = { front: 500, back: 2000, hint: 300 } as const;
/** Tarjetas que se pueden agregar de una vez. */
export const MAX_NEW_CARDS = 200;

/** El mazo de las tarjetas sin tema, en la dirección. */
export const LOOSE_DECK = "sin-tema";

export const deckHref = (topicId: string | null) => `/flashcards/${topicId ?? LOOSE_DECK}`;

// ── Etapas ───────────────────────────────────────────────────

export const CARD_STAGES = ["nueva", "aprendiendo", "firme"] as const;
export type CardStage = (typeof CARD_STAGES)[number];
export type StageCount = Record<CardStage, number>;

/** Si aguanta tres semanas sin verla, ya es memoria de largo plazo. */
const FIRM_DAYS = 21;

export function cardStage(card: Pick<CardInfo, "interval_days" | "last_reviewed_at">): CardStage {
  if (!card.last_reviewed_at) return "nueva";
  return card.interval_days >= FIRM_DAYS ? "firme" : "aprendiendo";
}

export function countStages(cards: CardInfo[]): StageCount {
  const count: StageCount = { nueva: 0, aprendiendo: 0, firme: 0 };
  for (const card of cards) count[cardStage(card)] += 1;
  return count;
}

/** `until` es el fin del día de la persona (ver `dayEnd`). */
export const isDue = (card: Pick<CardInfo, "next_review_at">, until: Date): boolean =>
  Date.parse(card.next_review_at) < until.getTime();

// ── Mazos ────────────────────────────────────────────────────

export interface Deck {
  /** null: tarjetas que no son de ningún tema. */
  topicId: string | null;
  total: number;
  due: number;
  stages: StageCount;
}

/** Las tarjetas por tema: primero los mazos con más para hoy, luego los más grandes. */
export function buildDecks(cards: CardInfo[], until: Date): Deck[] {
  const byTopic = new Map<string | null, CardInfo[]>();
  for (const card of cards) {
    byTopic.set(card.topic_id, [...(byTopic.get(card.topic_id) ?? []), card]);
  }
  return [...byTopic]
    .map(([topicId, own]) => ({
      topicId,
      total: own.length,
      due: own.filter((c) => isDue(c, until)).length,
      stages: countStages(own),
    }))
    .sort((a, b) => b.due - a.due || b.total - a.total);
}

/** Cuántas vuelven cada día, desde hoy. Las atrasadas cuentan hoy. */
export function forecast(cards: CardInfo[], now: Date, timeZone?: string, days = 7): number[] {
  const count = Array.from({ length: days }, () => 0);
  for (const card of cards) {
    const day = Math.max(0, daysUntil(new Date(card.next_review_at), now, timeZone));
    if (day < days) count[day] += 1;
  }
  return count;
}

// ── Pegar una lista ──────────────────────────────────────────

/** Del más inequívoco al menos: gana el que parte más líneas. */
const SEPARATORS = ["\t", "::", ";", " = ", " — ", " – ", " - ", ": "];
const QUESTION = /^(?:p|q|pregunta)\s*[:.)]\s*/i;
const ANSWER = /^(?:r|a|respuesta)\s*[:.)]\s*/i;

/**
 * Lee tarjetas de un texto pegado: una por línea («pregunta ; respuesta»), lo
 * que exportan Quizlet, Anki o una planilla, o pares «P: … / R: …». Una línea
 * sin separador sigue la respuesta anterior.
 */
export function parseCards(text: string): CardText[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const cards = lines.some((l) => QUESTION.test(l)) && lines.some((l) => ANSWER.test(l))
    ? readPairs(lines)
    : readLines(lines);
  return cards
    .map(({ front, back }) => ({ front: front.trim(), back: back.trim() }))
    .filter((c) => c.front && c.back)
    .slice(0, MAX_NEW_CARDS);
}

function readPairs(lines: string[]): CardText[] {
  const cards: CardText[] = [];
  let side: "front" | "back" = "front";
  for (const line of lines) {
    if (QUESTION.test(line)) {
      cards.push({ front: line.replace(QUESTION, ""), back: "" });
      side = "front";
      continue;
    }
    const current = cards.at(-1);
    if (!current || !line) continue;
    if (ANSWER.test(line)) side = "back";
    current[side] = `${current[side]}\n${line.replace(ANSWER, "")}`.trim();
  }
  return cards;
}

function readLines(lines: string[]): CardText[] {
  const parts = (line: string, separator: string) => {
    const at = line.indexOf(separator);
    return at > 0 ? [line.slice(0, at), line.slice(at + separator.length)] : null;
  };
  const hits = SEPARATORS.map((s) => lines.filter((l) => parts(l, s)).length);
  const most = Math.max(...hits);
  if (!most) return [];
  const separator = SEPARATORS[hits.indexOf(most)];

  const cards: CardText[] = [];
  for (const line of lines) {
    // Empieza por el separador: le falta la pregunta.
    if (/^(;|::)/.test(line)) continue;
    const pair = parts(line, separator);
    if (pair) cards.push({ front: pair[0].replace(/^[-*•]\s+/, ""), back: pair[1] });
    else if (line && cards.length) cards[cards.length - 1].back += `\n${line}`;
  }
  return cards;
}
