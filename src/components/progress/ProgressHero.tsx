"use client";

import { ArrowRight, Layers, Loader2, TrendingUp, type LucideIcon } from "lucide-react";

import type { StudyStep } from "@/lib/spark/study-plan";
import { cn } from "@/lib/utils/cn";
import { useCountUp } from "@/lib/utils/use-count-up";

import { StepAction } from "@/components/training/StepAction";
import { stepLook, stepMeta } from "@/components/training/step-look";
import { buttonVariants } from "@/components/ui/button";

import { ScoreRing } from "./ScoreRing";

/** Cómo vas, y el tema que está más cerca de subir de escalón. */
export function ProgressHero({
  title,
  next,
  average,
  facts,
  step,
}: {
  title: string;
  /** Qué falta para el próximo escalón. */
  next: string;
  average: number;
  facts: { kind: keyof typeof FACT_ICONS; text: string }[];
  /** Entrenar ese tema; null si no hay ninguno por subir. */
  step: StudyStep | null;
}) {
  const shown = useCountUp(average);
  const look = step && stepLook(step);

  return (
    <section className="spark-hero grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 rounded-[28px] p-6 text-white shadow-lift sm:p-8 md:gap-x-10 md:p-10">
      <div>
        <p className="text-[13px] font-semibold text-white/85">Cómo vas</p>
        <h2 className="mt-2 text-balance text-[26px] font-semibold leading-[1.1] tracking-tight md:text-[40px]">
          {title}
        </h2>
      </div>

      {/* Con espacio queda en el centro de las ondas del fondo. */}
      <div className="flex flex-col items-center gap-2 pt-1 md:row-span-2 md:justify-center md:pt-0">
        <ScoreRing
          value={shown}
          label={`Dominio promedio: ${average} de 100`}
          className="h-24 w-24 md:h-40 md:w-40"
        >
          <span className="text-[34px] font-bold leading-none tracking-tighter md:text-[56px]">{shown}</span>
          <span className="mt-1 hidden text-[13px] font-medium text-white/85 md:block">promedio</span>
        </ScoreRing>
        <span aria-hidden className="text-[13px] font-medium text-white/85 md:hidden">
          promedio
        </span>
      </div>

      <div className="col-span-2 md:col-span-1">
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/90 md:mt-3 md:text-[16px]">{next}</p>
        {step && look && (
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <StepAction
              step={step}
              className={cn(
                buttonVariants({ size: "lg" }),
                "bg-white text-ink shadow-soft hover:bg-white hover:opacity-95 disabled:opacity-90",
              )}
              busyLabel={
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                  Preparando…
                </>
              }
            >
              Entrenarlo
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </StepAction>
            <span className="inline-flex items-center gap-2 text-[14px] font-medium text-white/90">
              <look.Icon className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              {stepMeta(step, look.label)}
            </span>
          </div>
        )}
        {facts.length > 0 && (
          <ul className="mt-6 flex flex-wrap gap-2">
            {facts.map(({ kind, text }) => {
              const Icon = FACT_ICONS[kind];
              return (
                <li
                  key={kind}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[0.18] px-3.5 text-[13px] font-semibold"
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
                  {text}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

const FACT_ICONS = {
  rise: TrendingUp,
  cards: Layers,
} satisfies Record<string, LucideIcon>;
