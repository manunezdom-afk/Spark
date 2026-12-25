"use client";

import { useState, type PointerEvent } from "react";

import type { MasteryPoint } from "@/lib/spark/mastery";
import { STAGES } from "@/lib/spark/topic-status";
import { cn } from "@/lib/utils/cn";

import { ENGINE_LABELS } from "@/modules/spark/engines/catalog";

import { TrendDot, TrendLine, trendPoints } from "./TrendLine";

const DOMAIN: [number, number] = [0, 100];
/** Las dos metas que importan: desde ahí un tema está firme y dominado. */
const GOALS = STAGES.flatMap(({ name, from }) => (from !== null && from >= 70 ? [{ name, from }] : []));

/** Con la fecha ya escrita: en el servidor y en el teléfono el día puede no ser el mismo. */
export type ChartPoint = MasteryPoint & { day: string };

/** Cómo fue cambiando el dominio de un tema con cada sesión. */
export function MasteryChart({ points }: { points: ChartPoint[] }) {
  const last = points.length - 1;
  const [index, setIndex] = useState(last);
  const scores = points.map((p) => p.score);
  const places = trendPoints(scores, DOMAIN);
  const active = points[index];

  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - left) / width));
    setIndex(Math.round(ratio * last));
  };

  return (
    <section className="rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-soft md:p-7">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 className="text-[17px] font-semibold tracking-tight text-ink">Tu avance</h2>
          <p className="mt-0.5 text-[14px] text-ink-secondary">{summary(scores)}</p>
        </div>
        <p aria-live="polite" className="text-[14px] text-ink-secondary sm:text-right">
          <span className="block font-semibold text-ink">
            Sacaste {active.grade} · dominio {active.score}
          </span>
          {ENGINE_LABELS[active.engine]} · {active.day}
        </p>
      </div>

      <div
        role="group"
        aria-label={`Dominio por sesión: ${scores.join(", ")}. Usa las flechas para recorrerlas.`}
        tabIndex={0}
        onPointerMove={follow}
        onPointerDown={follow}
        onPointerLeave={(e) => e.pointerType === "mouse" && setIndex(last)}
        onKeyDown={(e) => {
          const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
          if (!step) return;
          e.preventDefault();
          setIndex(Math.min(last, Math.max(0, index + step)));
        }}
        // El dedo recorre la línea de lado; hacia abajo sigue moviendo la página.
        className="mt-6 touch-pan-y rounded-xl px-2 outline-none focus-visible:ring-2 focus-visible:ring-spark/40"
      >
        <div className="relative h-44 border-b border-black/[0.10] md:h-52">
          {GOALS.map(({ name, from }) => (
            <span
              key={name}
              aria-hidden
              className="absolute inset-x-0 border-t border-dashed border-ink-tertiary/60 text-[12px] leading-none text-ink-tertiary"
              style={{ top: `${100 - from}%` }}
            >
              <span className="absolute bottom-1 left-0">
                {name} {from}
              </span>
            </span>
          ))}
          <TrendLine values={scores} domain={DOMAIN} />
          {index !== last && (
            <span
              aria-hidden
              className="absolute inset-y-0 w-px bg-ink/20"
              style={{ left: `${places[index].x}%` }}
            />
          )}
          {places.map((place, i) => (
            <TrendDot key={points[i].id} {...place} className={cn(i === index && "h-4 w-4")} />
          ))}
        </div>
        <div aria-hidden className="mt-2 flex justify-between text-[12px] text-ink-tertiary">
          <span>{points[0].day}</span>
          <span>{points[last].day}</span>
        </div>
      </div>
    </section>
  );
}

function summary(scores: number[]): string {
  const from = scores[0];
  const to = scores[scores.length - 1];
  if (to > from) return `Estabas en ${from} y vas en ${to}.`;
  if (to < from) return `Estabas en ${from} y vas en ${to}: se recupera entrenando.`;
  return `Te mantienes en ${to}.`;
}
