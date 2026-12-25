"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import type { StudyStep } from "@/lib/spark/study-plan";

import { useStartSession } from "./useStartSession";

/** Lleva a cabo un paso del plan: abre su pantalla o empieza la sesión. */
export function StepAction({
  step,
  className,
  style,
  busyLabel,
  children,
}: {
  step: StudyStep;
  className?: string;
  style?: CSSProperties;
  /** Reemplaza el contenido mientras se crea la sesión. */
  busyLabel?: ReactNode;
  children: ReactNode;
}) {
  const { start, busy } = useStartSession();

  if (step.kind === "link") {
    return (
      <Link href={step.href} className={className} style={style}>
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
      style={style}
      onClick={() => void start({ engine: step.engine, topicIds: step.topicIds })}
    >
      {busy ? (busyLabel ?? children) : children}
    </button>
  );
}
