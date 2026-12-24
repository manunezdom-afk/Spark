import type { TopicLevel, TopicOption } from "@/lib/spark/study-plan";
import { daysUntil } from "@/lib/time/days";
import { formatDaysAhead } from "@/lib/time/relative";

/** Los escalones del dominio, con los mismos cortes que elige el método. */
export const STAGES = [
  { name: "Sin entrenar", from: null },
  { name: "Empezando", from: 0 },
  { name: "En camino", from: 45 },
  { name: "Firme", from: 70 },
  { name: "Dominado", from: 85 },
] as const;

export type StageName = (typeof STAGES)[number]["name"];

export function topicStage({ score, sessions }: Pick<TopicLevel, "score" | "sessions">): StageName {
  if (sessions === 0) return "Sin entrenar";
  return STAGES.findLast((s) => s.from !== null && score >= s.from)?.name ?? "Empezando";
}

/** Lo que un tema necesita ahora; null si está al día. */
export function topicNeed({ level, due }: Pick<TopicOption, "level" | "due">): string | null {
  if (level.openErrors > 0) {
    return `${level.openErrors} ${level.openErrors === 1 ? "error" : "errores"} por corregir`;
  }
  if (due) return "Le toca repaso";
  return level.sessions === 0 ? "Sin entrenar" : null;
}

/** «Repaso mañana», «Repaso en 5 días». */
export function nextReviewLabel(iso: string, now: Date, timeZone?: string): string {
  return `Repaso ${formatDaysAhead(daysUntil(new Date(iso), now, timeZone))}`;
}
