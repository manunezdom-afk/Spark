"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { STAGES, type StageName } from "@/lib/spark/topic-status";
import { cn } from "@/lib/utils/cn";

import { MasteryRing } from "@/components/mastery/MasteryRing";

/** Un tema en la escalera. */
export interface LadderTopic {
  id: string;
  title: string;
  stage: StageName;
  /** null si nunca se entrenó. */
  score: number | null;
  /** Lo que necesita ahora. */
  need: string | null;
}

/** De más claro a más intenso: se ve subir un tema de escalón en escalón. */
const LOOK: Record<StageName, { bar: string; hint: string; empty: string }> = {
  "Sin entrenar": { bar: "bg-black/[0.10]", hint: "Listos para empezar", empty: "Ya entrenaste todos tus temas." },
  Empezando: { bar: "bg-spark/35", hint: "Hasta 44", empty: "Ninguno está empezando ahora." },
  "En camino": { bar: "bg-spark/65", hint: "De 45 a 69", empty: "Aquí llegan tus temas desde los 45 puntos." },
  Firme: { bar: "bg-spark", hint: "De 70 a 84", empty: "Aquí llegan tus temas desde los 70 puntos." },
  Dominado: { bar: "bg-gradient-spark", hint: "Desde 85", empty: "Aquí llegan tus temas desde los 85 puntos." },
};

/** Los temas de cada columna antes de pedir ver el resto. */
const VISIBLE = 4;

/**
 * Los temas en su escalón de dominio. Con espacio, cada uno está parado sobre
 * el suyo; en el teléfono se toca un escalón y abajo aparecen sus temas.
 */
export function MasteryLadder({ topics }: { topics: LadderTopic[] }) {
  const steps = STAGES.map(({ name }) => ({ name, topics: topics.filter((t) => t.stage === name) }));
  // Llegan ordenados por lo que más necesita: se empieza por ahí.
  const [selected, setSelected] = useState<StageName>(
    () => (topics.find((t) => t.score !== null) ?? topics[0]).stage,
  );
  const [expanded, setExpanded] = useState<StageName[]>([]);
  const current = steps.find((s) => s.name === selected) ?? steps[0];

  return (
    <>
      <div className="lg:hidden">
        <div role="tablist" aria-label="Escalones" className="grid grid-cols-5 items-end gap-1.5 sm:gap-3">
          {steps.map(({ name, topics: own }, step) => {
            const active = name === selected;
            return (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`${name}: ${own.length} ${own.length === 1 ? "tema" : "temas"}`}
                onClick={() => setSelected(name)}
                className="flex flex-col items-center gap-2"
              >
                <span
                  className={cn(
                    "inline-flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-[14px] font-semibold transition-colors",
                    active
                      ? "bg-foreground text-background"
                      : own.length
                        ? "border border-black/[0.08] bg-white text-ink"
                        : "text-ink-tertiary",
                  )}
                >
                  {own.length}
                </span>
                <span
                  aria-hidden
                  className={cn("w-full rounded-xl", LOOK[name].bar)}
                  style={{ height: `${14 + step * 18}px` }}
                />
                {/* Alto fijo: unos nombres ocupan una línea y otros dos. */}
                <span
                  className={cn(
                    "-mx-1 h-8 text-center text-[11px] leading-tight [overflow-wrap:normal] min-[375px]:text-[12px]",
                    active ? "font-semibold text-ink" : "text-ink-secondary",
                  )}
                >
                  {name}
                </span>
              </button>
            );
          })}
        </div>
        <div role="tabpanel" aria-label={selected} className="mt-3">
          <p className="mb-3 text-[14px] text-ink-secondary">
            <span className="font-semibold text-ink">{selected}</span> · {LOOK[selected].hint}
          </p>
          {current.topics.length ? (
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {current.topics.map((topic) => (
                <li key={topic.id}>
                  <Link
                    href={`/topics/${topic.id}`}
                    className="flex h-full items-center gap-3.5 rounded-2xl border border-black/[0.06] bg-white p-3.5 shadow-soft"
                  >
                    <MasteryRing score={topic.score} size={46} />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink">
                        {topic.title}
                      </span>
                      {topic.score !== null && topic.need && (
                        <span className="mt-0.5 block text-[13px] text-ink-secondary">{topic.need}</span>
                      )}
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-ink-tertiary" strokeWidth={1.5} aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed border-black/[0.12] px-4 py-5 text-center text-[14px] text-ink-secondary">
              {LOOK[selected].empty}
            </p>
          )}
        </div>
      </div>

      <ol className="hidden items-end gap-x-3 lg:grid lg:grid-cols-5">
        {steps.map(({ name, topics: own }, step) => {
          const all = expanded.includes(name) || own.length <= VISIBLE + 1;
          return (
            <li key={name} className="flex flex-col">
              <ul className="flex flex-col gap-2">
                {(all ? own : own.slice(0, VISIBLE)).map((topic) => (
                  <li key={topic.id}>
                    <Link
                      href={`/topics/${topic.id}`}
                      className="block rounded-2xl border border-black/[0.06] bg-white p-3.5 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift"
                    >
                      <span className="line-clamp-3 text-[15px] font-semibold leading-snug text-ink">
                        {topic.title}
                      </span>
                      {topic.score !== null && (
                        <span className="mt-1 block text-[13px] leading-snug text-ink-secondary">
                          <span className="text-[15px] font-semibold text-spark-deep">{topic.score}</span>
                          {topic.need && ` · ${topic.need}`}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
              {!all && (
                <button
                  type="button"
                  onClick={() => setExpanded([...expanded, name])}
                  className="mt-2 rounded-full py-1.5 text-[13px] font-semibold text-ink-secondary transition-colors hover:bg-black/[0.04] hover:text-ink"
                >
                  y {own.length - VISIBLE} más
                </button>
              )}
              <div className="mt-3">
                <span
                  aria-hidden
                  className={cn("block h-[var(--alto)] rounded-2xl", LOOK[name].bar)}
                  style={{ "--alto": `${20 + step * 26}px` } as CSSProperties}
                />
                <p className="mt-2 text-[15px] font-semibold text-ink">
                  {name}
                  <span className="ml-1.5 font-medium text-ink-tertiary">{own.length}</span>
                </p>
                <p className="text-[13px] text-ink-secondary">{LOOK[name].hint}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
