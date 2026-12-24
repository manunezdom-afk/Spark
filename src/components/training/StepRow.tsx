import { ArrowRight, Loader2 } from "lucide-react";

import type { StudyStep } from "@/lib/spark/study-plan";
import { cn } from "@/lib/utils/cn";
import { hexToRgba } from "@/lib/utils/color";

import { stepLook, stepMeta } from "./step-look";
import { StepAction } from "./StepAction";

/** Un paso del plan en una fila: toda la fila es el botón. */
export function StepRow({
  step,
  emphasis = false,
  narrow = false,
}: {
  step: StudyStep;
  emphasis?: boolean;
  /** Va en una columna lateral: en pantallas grandes el texto necesita el ancho. */
  narrow?: boolean;
}) {
  const { Icon, accent, ink, label } = stepLook(step);
  return (
    <StepAction
      step={step}
      className={cn(
        "group flex w-full items-center gap-4 rounded-3xl border p-4 text-left shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift disabled:opacity-60 md:p-5",
        narrow && "lg:items-start lg:gap-3.5 lg:p-4",
        emphasis
          ? "border-2 border-spark/60 bg-white hover:border-spark"
          : "border-black/[0.06] bg-white/80 hover:border-black/[0.10] hover:bg-white",
      )}
      busyLabel={
        <span className="flex items-center gap-3 py-2.5 text-[14px] font-medium text-ink-secondary">
          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
          Preparando tu sesión…
        </span>
      }
    >
      <span
        className={cn(
          "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl",
          narrow && "lg:h-11 lg:w-11",
        )}
        style={{ background: hexToRgba(accent, 0.12), color: ink }}
      >
        <Icon className="h-5 w-5" strokeWidth={1.5} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold" style={{ color: ink }}>
          {stepMeta(step, label)}
        </span>
        <span className="mt-0.5 block text-[16px] font-semibold leading-snug tracking-tight text-ink">
          {step.title}
        </span>
        <span className="mt-0.5 block text-[14px] leading-snug text-ink-secondary">
          {step.reason}
        </span>
      </span>
      <ArrowRight
        className={cn(
          "h-5 w-5 shrink-0 text-ink-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-ink",
          narrow && "lg:hidden",
        )}
        strokeWidth={1.5}
        aria-hidden
      />
    </StepAction>
  );
}
