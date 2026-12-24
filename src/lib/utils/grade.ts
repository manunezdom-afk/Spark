export type GradeTone = "high" | "mid" | "low";

/** Los mismos cortes en toda la app: desde 70 va bien, bajo 45 hay que volver. */
export function gradeTone(score: number): GradeTone {
  if (score >= 70) return "high";
  return score >= 45 ? "mid" : "low";
}

/** Colores de una nota, con contraste suficiente para texto pequeño. */
export const GRADE_CLASSES: Record<GradeTone, string> = {
  high: "border-emerald-200 bg-emerald-50 text-emerald-700",
  mid: "border-amber-200 bg-amber-50 text-amber-800",
  low: "border-rose-200 bg-rose-50 text-rose-700",
};
