import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";
import { hexToRgba } from "@/lib/utils/color";

import { NovaMark } from "@/components/nova/NovaMark";

import { usesNova } from "@/modules/spark/engines/catalog";
import { getEngineTheme } from "@/modules/spark/engines/themes";
import type { LearningEngine } from "@/modules/spark/types";

/** Lo que hay que mirar ahora, casi siempre dicho por Nova: borde con el color del método. */
export function ChallengeCard({
  engine,
  label,
  aside,
  busy = false,
  className,
  children,
}: {
  engine: LearningEngine;
  /** Qué pasa aquí: «Nova pregunta», «Nova objeta»… */
  label: string;
  /** Dato a la derecha de la cabecera (capa, nota). */
  aside?: ReactNode;
  busy?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const theme = getEngineTheme(engine);
  return (
    <article
      aria-busy={busy}
      className={cn(
        "engine-card-rise relative overflow-hidden rounded-3xl border p-5 md:p-7",
        className,
      )}
      style={{
        borderColor: hexToRgba(theme.accent, 0.2),
        boxShadow: `0 12px 36px ${hexToRgba(theme.accent, 0.1)}`,
        background: `radial-gradient(circle at 100% 0%, ${hexToRgba(theme.accent, 0.13)}, transparent 300px), rgba(255,255,255,0.92)`,
      }}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 w-1"
        style={{ background: theme.accent }}
      />
      <header className="relative mb-4 flex flex-wrap items-center justify-between gap-2">
        <span
          className="inline-flex h-7 items-center gap-2 rounded-full border px-3 text-[12px] font-semibold"
          style={{
            background: hexToRgba(theme.accent, 0.08),
            borderColor: hexToRgba(theme.accent, 0.22),
            color: theme.ink,
          }}
        >
          {usesNova(engine) ? (
            <NovaMark size={12} className={busy ? "animate-pulse" : undefined} />
          ) : (
            <theme.Icon className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
          )}
          {label}
        </span>
        {aside}
      </header>
      <div className="relative">{children}</div>
    </article>
  );
}
