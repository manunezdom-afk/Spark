import { shiftDay } from "@/lib/time/days";
import { cn } from "@/lib/utils/cn";

const WEEKDAYS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/** Cuántas tarjetas vuelven cada uno de los próximos días. */
export function Forecast({ counts, today }: { counts: number[]; today: string }) {
  const most = Math.max(...counts, 1);
  return (
    <ol className="grid grid-cols-7 gap-1.5">
      {counts.map((count, i) => {
        const day = new Date(`${shiftDay(today, i)}T12:00:00Z`);
        const isToday = i === 0;
        return (
          <li key={i} className="flex flex-col items-center gap-1.5">
            <span className="flex h-24 w-full flex-col items-center justify-end gap-1">
              <span
                className={cn("text-[13px] font-semibold", count ? "text-ink" : "text-ink-tertiary")}
              >
                {count}
              </span>
              <span
                aria-hidden
                className={cn(
                  "w-full max-w-9 rounded-lg",
                  !count ? "bg-black/[0.06]" : isToday ? "bg-gradient-spark" : "bg-spark/50",
                )}
                style={{ height: count ? `${12 + (count / most) * 56}px` : "4px" }}
              />
            </span>
            <span className={cn("text-[12px]", isToday ? "font-semibold text-ink" : "text-ink-secondary")}>
              {isToday ? "Hoy" : WEEKDAYS[day.getUTCDay()]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
