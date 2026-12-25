"use client";

import { useState } from "react";

import { cn } from "@/lib/utils/cn";

interface Day {
  date: string;
  count: number;
}

const WEEKDAYS = ["Lun", "", "Mié", "", "Vie", "", ""];
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const TONES = ["bg-black/[0.05]", "bg-spark/35", "bg-spark/60", "bg-spark", "bg-spark-deep"];

/** Cada día de las últimas semanas, más intenso cuanto más se entrenó. */
export function ActivityHeatmap({ days }: { days: Day[] }) {
  const [active, setActive] = useState<Day | null>(null);
  if (!days.length) return null;

  const weeks = toWeeks(days);
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const trained = days.filter((d) => d.count > 0).length;

  return (
    <div>
      <div
        role="img"
        aria-label={`${sessions(total)} en ${trained} días distintos`}
        className="grid gap-1 sm:gap-1.5"
        style={{ gridTemplateColumns: `2rem repeat(${weeks.length}, minmax(0, 1fr))` }}
        // Un solo oyente para los 84 días: con el mouse al pasar, con el dedo al tocar.
        onPointerOver={(e) => {
          const date = (e.target as HTMLElement).dataset.date;
          setActive(days.find((d) => d.date === date) ?? null);
        }}
        onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
      >
        <span />
        {weeks.map((week, i) => (
          <span key={i} className="h-4 whitespace-nowrap text-[12px] leading-none text-ink-tertiary">
            {monthLabel(weeks, i)}
          </span>
        ))}
        {WEEKDAYS.map((label, weekday) => [
          <span key={weekday} className="flex items-center text-[12px] leading-none text-ink-tertiary">
            {label}
          </span>,
          ...weeks.map((week, i) => {
            const day = week[weekday];
            return day ? (
              <span
                key={day.date}
                data-date={day.date}
                className={cn(
                  "aspect-square rounded-[5px] outline-2 outline-offset-1 outline-ink",
                  TONES[Math.min(day.count, TONES.length - 1)],
                  day.date === active?.date && "outline",
                )}
              />
            ) : (
              <span key={`vacio-${i}`} />
            );
          }),
        ])}
      </div>
      <div className="mt-4 flex items-center justify-between gap-4 text-[13px] text-ink-secondary">
        <p>
          {active ? (
            <>
              <span className="font-semibold text-ink">{active.count ? sessions(active.count) : "Sin sesiones"}</span>
              {" · "}
              {dayName(active.date)}
            </>
          ) : (
            "Cada cuadro es un día"
          )}
        </p>
        <p aria-hidden className="flex shrink-0 items-center gap-1">
          <span className="mr-1">Menos</span>
          {TONES.map((tone) => (
            <span key={tone} className={cn("h-3 w-3 rounded-[4px]", tone)} />
          ))}
          <span className="ml-1">Más</span>
        </p>
      </div>
    </div>
  );
}

const at = (date: string) => new Date(`${date}T12:00:00Z`);
const sessions = (count: number) => `${count} ${count === 1 ? "sesión" : "sesiones"}`;

/** Semanas de lunes a domingo; la primera y la última pueden ir incompletas. */
function toWeeks(days: Day[]): (Day | undefined)[][] {
  const offset = (at(days[0].date).getUTCDay() + 6) % 7;
  const cells = [...Array.from({ length: offset }, () => undefined), ...days];
  return Array.from({ length: Math.ceil(cells.length / 7) }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** El mes, sobre la primera semana que lo toca. */
function monthLabel(weeks: (Day | undefined)[][], i: number): string | null {
  const month = (week: (Day | undefined)[] | undefined) => {
    const last = week?.findLast((day) => day !== undefined);
    return last ? at(last.date).getUTCMonth() : null;
  };
  const own = month(weeks[i]);
  if (own === null || own === month(weeks[i - 1])) return null;
  // La primera semana suele traer solo el final de un mes: cede el lugar al que empieza.
  if (i === 0 && month(weeks[1]) !== own) return null;
  return MONTHS[own];
}

function dayName(date: string): string {
  return at(date).toLocaleDateString("es", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}
