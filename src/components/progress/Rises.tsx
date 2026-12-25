import Link from "next/link";
import { ArrowUp } from "lucide-react";

import { gain, type Rise } from "@/lib/spark/mastery";

import { TrendDot, TrendLine, trendPoints } from "./TrendLine";

/** Los temas que más subieron: la prueba de que entrenar sirve. */
export function Rises({ rises }: { rises: Rise[] }) {
  // La misma escala para todos: así se pueden comparar entre ellos.
  const all = rises.flatMap((r) => r.scores);
  const domain: [number, number] = [Math.max(0, Math.min(...all) - 8), Math.max(...all)];
  return (
    <ul className="grid gap-3 md:grid-cols-3">
      {rises.map((rise) => {
        const { topicId, title, scores } = rise;
        const end = trendPoints(scores, domain)[scores.length - 1];
        return (
          <li key={topicId}>
            <Link
              href={`/topics/${topicId}`}
              className="flex h-full items-center justify-between gap-4 rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-black/[0.10] hover:bg-white hover:shadow-lift md:flex-col md:items-stretch"
            >
              <span className="min-w-0">
                <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink md:line-clamp-1">
                  {title}
                </span>
                <span className="mt-2 flex items-center gap-2.5">
                  <span className="text-[32px] font-semibold leading-none tracking-tight text-ink">
                    {scores[scores.length - 1]}
                  </span>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[13px] font-semibold text-emerald-700">
                    <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} aria-label="Subió" />
                    {gain(rise)}
                  </span>
                </span>
                <span className="mt-1.5 block text-[13px] text-ink-secondary">Estaba en {scores[0]}</span>
              </span>
              <span className="relative mr-1.5 h-14 w-28 shrink-0 md:mr-0 md:mt-1 md:h-16 md:w-auto">
                <TrendLine values={scores} domain={domain} />
                <TrendDot {...end} />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
