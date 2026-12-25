import { Check, Flame } from "lucide-react";

import type { StudyRhythm } from "@/lib/spark/weekly-stats";
import { cn } from "@/lib/utils/cn";

/** La constancia de un vistazo: racha y los últimos siete días. */
export function WeekStrip({ rhythm }: { rhythm: StudyRhythm }) {
  return (
    <section className="flex flex-col gap-6 rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-soft md:flex-row md:items-center md:justify-between md:p-7">
      <Streak rhythm={rhythm} />
      <ol className="flex justify-between gap-1.5 sm:gap-3">
        {rhythm.week.map(({ date, count }, i) => {
          const isToday = i === rhythm.week.length - 1;
          const day = new Date(`${date}T12:00:00Z`);
          return (
            <li key={date} className="flex flex-col items-center gap-1.5">
              <span
                className={cn(
                  "inline-flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-medium",
                  count > 0
                    ? "bg-gradient-spark text-white"
                    : isToday
                      ? "border-2 border-dashed border-spark/60 text-ink"
                      : "bg-surface-sunken text-ink-tertiary",
                )}
              >
                {count > 0 ? <Check className="h-4 w-4" strokeWidth={1.5} aria-hidden /> : day.getUTCDate()}
              </span>
              <span className={cn("text-[12px]", isToday ? "font-semibold text-ink" : "text-ink-secondary")}>
                {isToday ? "Hoy" : WEEKDAYS[day.getUTCDay()]}
              </span>
              <span className="sr-only">{count > 0 ? "entrenaste" : "sin entrenar"}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Cuántos días seguidos llevas, y qué hacer para no cortarla. */
export function Streak({ rhythm }: { rhythm: StudyRhythm }) {
  const { streak, week, weekSessions, weekMinutes } = rhythm;
  const trainedToday = (week.at(-1)?.count ?? 0) > 0;
  return (
    <div className="flex items-center gap-4">
      <span
        className={cn(
          "inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl",
          streak > 0 ? "bg-gradient-spark text-white" : "bg-surface-sunken text-ink-tertiary",
        )}
      >
        <Flame className="h-6 w-6" strokeWidth={1.5} />
      </span>
      <div>
        <p className="text-[20px] font-semibold leading-tight tracking-tight text-ink">
          {streak > 0 ? `${streak} ${streak === 1 ? "día" : "días"} de racha` : "Empieza tu racha"}
        </p>
        <p className="mt-0.5 text-[14px] text-ink-secondary">
          {streak > 0 && !trainedToday
            ? "Entrena hoy para no perderla."
            : weekSessions > 0
              ? `${weekSessions} ${weekSessions === 1 ? "sesión" : "sesiones"} y ${formatMinutes(weekMinutes)} en 7 días`
              : "Una sesión corta al día alcanza."}
        </p>
      </div>
    </div>
  );
}

const WEEKDAYS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ""}`;
}
