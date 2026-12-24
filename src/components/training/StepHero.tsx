"use client";

import type { ReactNode } from "react";
import { ArrowRight, Loader2 } from "lucide-react";

import type { StudyStep } from "@/lib/spark/study-plan";
import { cn } from "@/lib/utils/cn";

import { buttonVariants } from "@/components/ui/button";

import { stepLook, stepMeta } from "./step-look";
import { StepAction } from "./StepAction";

/** El paso más importante de la pantalla: uno solo, imposible de no ver. */
export function StepHero({
  step,
  eyebrow,
  aside,
}: {
  step: StudyStep;
  eyebrow: string;
  /** Acción secundaria, junto al botón. */
  aside?: ReactNode;
}) {
  const { Icon, label } = stepLook(step);
  const meta = stepMeta(step, label);
  return (
    <section className="spark-hero relative rounded-[28px] p-6 text-white shadow-lift sm:p-8 md:p-10">
      <div className="flex items-center justify-between gap-8">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-white/85">{eyebrow}</p>
          <h2 className="mt-2 text-balance text-[28px] font-semibold leading-[1.1] tracking-tight md:text-[40px]">
            {step.title}
          </h2>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/90 md:text-[16px]">
            {step.reason}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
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
              {step.cta}
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </StepAction>
            {meta && (
              <span className="inline-flex items-center gap-2 text-[14px] font-medium text-white/90">
                <Icon className="h-4 w-4 md:hidden" strokeWidth={1.5} aria-hidden />
                {meta}
              </span>
            )}
            {aside}
          </div>
        </div>
        <div aria-hidden className="relative hidden h-40 w-40 shrink-0 md:block">
          <span className="absolute inset-0 animate-[spin_26s_linear_infinite] rounded-full border border-dashed border-white/45" />
          <span className="absolute inset-4 animate-[spin_18s_linear_infinite_reverse] rounded-full border border-dashed border-white/35" />
          <span className="absolute inset-9 inline-flex items-center justify-center rounded-full bg-white/20 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)]">
            <Icon className="h-9 w-9" strokeWidth={1.5} />
          </span>
        </div>
      </div>
    </section>
  );
}
