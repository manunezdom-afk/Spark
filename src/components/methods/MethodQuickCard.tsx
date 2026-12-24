import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/utils/cn";
import { hexToRgba } from "@/lib/utils/color";

import {
  ENGINE_DESCRIPTIONS,
  ENGINE_LABELS,
  METHOD_MINUTES,
  type MethodEngine,
} from "@/modules/spark/engines/catalog";
import { getEngineTheme } from "@/modules/spark/engines/themes";

/**
 * Un método, con su color y qué se hace en él. Abre la sesión ya elegido; con
 * `preview` solo lo presenta (en la portada todavía no hay sesión que abrir).
 */
export function MethodQuickCard({
  engine,
  index = 0,
  preview = false,
}: {
  engine: MethodEngine;
  index?: number;
  preview?: boolean;
}) {
  const { Icon, accent, ink } = getEngineTheme(engine);
  const style = {
    "--mqc-bg": hexToRgba(accent, 0.06),
    "--mqc-bg-hover": hexToRgba(accent, preview ? 0.06 : 0.1),
    "--mqc-border": hexToRgba(accent, 0.16),
    "--mqc-border-hover": hexToRgba(accent, preview ? 0.16 : 0.4),
    "--mqc-shadow-hover": preview ? "none" : `0 12px 30px -6px ${hexToRgba(accent, 0.24)}`,
    animation: `fade-up 320ms ${index * 40}ms ease-out both`,
  } as CSSProperties;
  const className = cn(
    "method-quick-card group flex flex-col gap-3 rounded-3xl border p-4 md:p-5",
    !preview && "hover:-translate-y-0.5 active:scale-[0.985]",
  );

  const body = (
    <>
      <span className="flex items-start justify-between">
        <span
          className="inline-flex h-11 w-11 items-center justify-center rounded-2xl text-white"
          style={{ background: accent }}
        >
          <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
        </span>
        {!preview && (
          <ArrowUpRight
            className="h-4 w-4 text-ink-tertiary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            strokeWidth={1.5}
            aria-hidden
          />
        )}
      </span>
      <span className="flex flex-col gap-1">
        <span className="text-[15px] font-semibold leading-tight tracking-tight text-ink md:text-[16px]">
          {ENGINE_LABELS[engine]}
        </span>
        <span className="text-[13px] leading-snug text-ink-secondary md:text-[14px]">
          {ENGINE_DESCRIPTIONS[engine]}
        </span>
        <span className="mt-1 text-[13px] font-semibold" style={{ color: ink }}>
          {METHOD_MINUTES[engine]} min
        </span>
      </span>
    </>
  );

  return preview ? (
    <div className={className} style={style}>
      {body}
    </div>
  ) : (
    <Link href={`/sessions/new?engine=${engine}`} className={className} style={style}>
      {body}
    </Link>
  );
}
