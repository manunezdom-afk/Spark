import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";

import type { StudyStep } from "@/lib/spark/study-plan";
import { cn } from "@/lib/utils/cn";
import { hexToRgba } from "@/lib/utils/color";

import { MasteryRing } from "@/components/mastery/MasteryRing";
import { StepAction } from "@/components/training/StepAction";
import { stepLook, stepMeta } from "@/components/training/step-look";

export interface TopicItem {
  id: string;
  title: string;
  /** La materia; null si no tiene. */
  subject: string | null;
  /** Color de su materia en Kairos. */
  color: string | null;
  /** Dominio; null si nunca se entrenó. */
  score: number | null;
  /** «2 errores por corregir», «Repaso en 5 días». */
  note: string | null;
  urgent: boolean;
  /** Lo que conviene hacer ahora; null si está al día. */
  step: StudyStep | null;
}

/** Un tema de un vistazo: cuánto lo dominas y, a un toque, lo que le falta. */
export function TopicCard({ topic }: { topic: TopicItem }) {
  const { id, title, subject, color, score, note, urgent, step } = topic;
  return (
    <article className="relative flex h-full flex-col justify-between gap-4 rounded-3xl border border-black/[0.06] bg-white/80 p-4 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-black/[0.10] hover:bg-white hover:shadow-lift md:p-5">
      {/* El enlace cubre toda la tarjeta; el botón de abajo queda por encima. */}
      <Link
        href={`/topics/${id}`}
        className="flex items-center gap-4 rounded-2xl after:absolute after:inset-0 after:rounded-3xl"
      >
        <MasteryRing score={score} size={60} />
        <span className="min-w-0 flex-1">
          {subject && (
            <span className="flex items-center gap-1.5 text-[13px] text-ink-secondary">
              {color && (
                <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
              )}
              <span className="truncate">{subject}</span>
            </span>
          )}
          <span className="line-clamp-2 text-[16px] font-semibold leading-snug tracking-tight text-ink">
            {title}
          </span>
          {note && (
            <span
              className={cn(
                "mt-1 block text-[13px]",
                urgent ? "font-semibold text-spark-deep" : "text-ink-secondary",
              )}
            >
              {note}
            </span>
          )}
        </span>
      </Link>
      {step && <StepPill step={step} topic={title} />}
    </article>
  );
}

function StepPill({ step, topic }: { step: StudyStep; topic: string }) {
  const { Icon, accent, ink, label } = stepLook(step);
  const text = step.engine ? stepMeta(step, label) : step.title;
  return (
    <StepAction
      step={step}
      className="group/paso relative z-10 flex h-11 w-full items-center gap-2.5 rounded-2xl px-3.5 text-[14px] font-semibold transition-opacity hover:opacity-80 disabled:opacity-60"
      style={{ background: hexToRgba(accent, 0.1), color: ink }}
      busyLabel={
        <>
          <Loader2 className="h-[18px] w-[18px] animate-spin" strokeWidth={1.5} />
          Preparando…
        </>
      }
    >
      <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} aria-hidden />
      <span className="truncate">
        {text}
        <span className="sr-only">: {topic}</span>
      </span>
      <ArrowRight
        className="ml-auto h-4 w-4 shrink-0 transition-transform group-hover/paso:translate-x-0.5"
        strokeWidth={1.5}
        aria-hidden
      />
    </StepAction>
  );
}
