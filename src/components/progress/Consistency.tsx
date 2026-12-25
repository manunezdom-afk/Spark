import { longestStreak } from "@/lib/spark/stats";
import type { StudyRhythm } from "@/lib/spark/weekly-stats";

import { Streak } from "@/components/dashboard/WeekStrip";

import { ActivityHeatmap } from "./ActivityHeatmap";

/** Qué tan seguido entrenas: la racha y cada día de las últimas 12 semanas. */
export function Consistency({ rhythm }: { rhythm: StudyRhythm }) {
  const { heatmap } = rhythm;
  const best = longestStreak(heatmap);
  const facts = [
    { label: "Tu mejor racha", value: `${best} ${best === 1 ? "día" : "días"}` },
    { label: "Días que entrenaste", value: heatmap.filter((d) => d.count > 0).length },
    { label: "Sesiones terminadas", value: heatmap.reduce((sum, d) => sum + d.count, 0) },
  ];
  return (
    <section className="grid gap-7 rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-soft md:p-7 lg:grid-cols-2 lg:gap-14">
      <div className="flex flex-col justify-between gap-5">
        <Streak rhythm={rhythm} />
        <dl className="divide-y divide-black/[0.06] text-[15px]">
          {facts.map(({ label, value }) => (
            <div key={label} className="flex items-baseline justify-between gap-4 py-3 last:pb-0">
              <dt className="text-ink-secondary">{label}</dt>
              <dd className="font-semibold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <ActivityHeatmap days={heatmap} />
    </section>
  );
}
