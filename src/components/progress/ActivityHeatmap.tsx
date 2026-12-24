import { cn } from "@/lib/utils/cn";

const WEEKDAYS = ["Lun", "", "Mié", "", "Vie", "", ""];

/** Cada día de las últimas semanas, más intenso cuanto más se entrenó. */
export function ActivityHeatmap({ days }: { days: { date: string; count: number }[] }) {
  if (!days.length) return null;
  // Las columnas son semanas de lunes a domingo: la primera puede ir incompleta.
  const offset = (weekday(days[0].date) + 6) % 7;
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const active = days.filter((d) => d.count > 0).length;

  return (
    <div
      role="img"
      aria-label={`${total} sesiones en ${active} días distintos`}
      className="grid w-full max-w-xl grid-flow-col grid-rows-7 gap-1.5"
      style={{ gridAutoColumns: "minmax(0, 1fr)", gridTemplateColumns: "2.25rem" }}
    >
      {WEEKDAYS.map((label, i) => (
        <span key={i} className="flex items-center text-[12px] leading-none text-ink-tertiary">
          {label}
        </span>
      ))}
      {Array.from({ length: offset }, (_, i) => (
        <span key={`vacio-${i}`} />
      ))}
      {days.map(({ date, count }) => (
        <span
          key={date}
          title={`${dayName(date)}: ${count === 0 ? "sin sesiones" : count === 1 ? "1 sesión" : `${count} sesiones`}`}
          className={cn("aspect-square rounded-[5px]", TONES[Math.min(count, TONES.length - 1)])}
        />
      ))}
    </div>
  );
}

const TONES = ["bg-black/[0.05]", "bg-spark/35", "bg-spark/60", "bg-spark", "bg-spark-deep"];

const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();

function dayName(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("es", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}
