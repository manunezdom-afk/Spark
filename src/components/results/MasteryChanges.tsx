import { ArrowRight } from "lucide-react";

import type { MasteryRow } from "@/lib/spark/session-result";

/** Cuánto movió esta sesión el dominio de cada tema. */
export function MasteryChanges({ rows }: { rows: MasteryRow[] }) {
  return (
    <section className="rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-soft md:p-6">
      <h2 className="text-[17px] font-semibold tracking-tight text-ink">Tu dominio</h2>
      <ul className="mt-4 flex flex-col gap-5">
        {rows.map(({ title, before, after }) => {
          const gain = Math.max(0, after - (before ?? 0));
          return (
            <li key={title}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-[14px] font-medium text-ink">{title}</span>
                <span className="inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold text-ink">
                  {before !== null && before !== after && (
                    <>
                      <span className="font-medium text-ink-tertiary">{before}</span>
                      <ArrowRight className="h-3 w-3 text-ink-tertiary" strokeWidth={1.5} aria-label="a" />
                    </>
                  )}
                  {after}
                </span>
              </div>
              <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-black/[0.06]">
                <span className="h-full bg-spark/55" style={{ width: `${after - gain}%` }} />
                <span className="h-full bg-gradient-spark" style={{ width: `${gain}%` }} />
              </div>
              <p className="mt-1.5 text-[13px] text-ink-secondary">{explain(before, after)}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function explain(before: number | null, after: number): string {
  if (before === null) return "Tu primera marca en este tema.";
  if (after > before) return `Subiste ${after - before} ${after - before === 1 ? "punto" : "puntos"}.`;
  if (after < before) return "Bajó un poco: es el promedio de tus sesiones y se recupera entrenando.";
  return "Se mantiene igual.";
}
