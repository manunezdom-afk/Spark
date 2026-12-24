"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import type { StudyStep } from "@/lib/spark/study-plan";

import { useStartSession } from "./useStartSession";

/** Lleva a cabo un paso del plan: abre su pantalla o empieza la sesión. */
export function StepAction({
  step,
  className,
  busyLabel,
  children,
}: {
  step: StudyStep;
  className?: string;
  /** Reemplaza el contenido mientras se crea la sesión. */
  busyLabel?: ReactNode;
  children: ReactNode;
}) {
  const { start, busy } = useStartSession();

  if (step.kind === "link") {
    return (
      <Link href={step.href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <button
      type="button"
      disabled={busy}
      aria-busy={busy}
      className={className}
      onClick={() => void start({ engine: step.engine, topicIds: step.topicIds })}
    >
      {busy ? (busyLabel ?? children) : children}
    </button>
  );
}
