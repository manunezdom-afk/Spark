import { sm2 } from "@/modules/spark/scheduler/sm2";
import type { SparkFlashcard } from "@/modules/spark/types";

/** Cómo salió una tarjeta. `quality` es la nota que usa el planificador (0–5). */
export const RATINGS = [
  { quality: 1, label: "No la sabía", classes: "border-rose-200 bg-rose-50 text-rose-800 hover:border-rose-400" },
  { quality: 3, label: "Me costó", classes: "border-amber-200 bg-amber-50 text-amber-900 hover:border-amber-400" },
  { quality: 4, label: "La sabía", classes: "border-sky-200 bg-sky-50 text-sky-900 hover:border-sky-400" },
  { quality: 5, label: "Muy fácil", classes: "border-emerald-200 bg-emerald-50 text-emerald-900 hover:border-emerald-400" },
] as const;

export type Rating = (typeof RATINGS)[number];

/** Al practicar solo importa si salió o no. */
export const PRACTICE_RATINGS = [RATINGS[0], RATINGS[2]];

/** Una tarjeta que no se sabía se pregunta otra vez antes de terminar. */
export const isFailed = (rating: Rating) => rating.quality < 3;

export type CardSchedule = Pick<SparkFlashcard, "ease_factor" | "interval_days" | "repetitions">;

/** Los números con los que queda la tarjeta después de esa respuesta. */
export function reschedule(card: CardSchedule, rating: Rating): CardSchedule {
  const { ease_factor, interval_days, repetitions } = sm2({ ...card, quality: rating.quality });
  return { ease_factor, interval_days, repetitions };
}

/** Cuándo vuelve: «al final», «mañana», «en 6 días», «en 2 meses». */
export function returnLabel(card: CardSchedule, rating: Rating): string {
  if (isFailed(rating)) return "vuelve al final";
  const days = reschedule(card, rating).interval_days;
  if (days <= 1) return "mañana";
  if (days < 45) return `en ${days} días`;
  return `en ${Math.round(days / 30)} meses`;
}
