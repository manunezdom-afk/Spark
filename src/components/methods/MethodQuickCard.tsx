import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils/cn";
import { hexToRgba } from "@/lib/utils/color";

import {
  ENGINE_LABELS,
  METHOD_DESCRIPTIONS,
  METHOD_ENGINES,
  methodDetail,
  type MethodEngine,
} from "@/modules/spark/engines/catalog";
import { getEngineTheme } from "@/modules/spark/engines/themes";

/**
 * Un método, con su color y qué se hace en él. Abre la sesión ya elegido; con
 * `preview` solo lo presenta (en la portada todavía no hay sesión que abrir).
 */
export function MethodQuickCard({ engine, preview = false }: { engine: MethodEngine; preview?: boolean }) {
  return (
    <QuickCard
      {...getEngineTheme(engine)}
      title={ENGINE_LABELS[engine]}
      text={METHOD_DESCRIPTIONS[engine]}
      detail={methodDetail(engine)}
      order={METHOD_ENGINES.indexOf(engine)}
      href={preview ? null : `/sessions/new?engine=${engine}`}
    />
  );
}

export function QuickCard({
  Icon,
  accent,
  ink,
  title,
  text,
  detail,
  order,
  href,
}: {
  Icon: LucideIcon;
  accent: string;
  /** Tono oscuro del acento, para texto. */
  ink: string;
  title: string;
  text: string;
  detail: string;
  /** Lugar en la grilla: aparecen una tras otra. */
  order: number;
  /** null si solo se presenta. */
  href: string | null;
}) {
  const style = {
    "--mqc-bg": hexToRgba(accent, 0.06),
    "--mqc-bg-hover": hexToRgba(accent, href ? 0.1 : 0.06),
    "--mqc-border": hexToRgba(accent, 0.16),
    "--mqc-border-hover": hexToRgba(accent, href ? 0.4 : 0.16),
    "--mqc-shadow-hover": href ? `0 12px 30px -6px ${hexToRgba(accent, 0.24)}` : "none",
    animation: `fade-up 320ms ${order * 40}ms ease-out both`,
  } as CSSProperties;
  const className = cn(
    "method-quick-card group flex flex-1 items-start gap-3.5 rounded-3xl border p-4 md:p-5",
    href && "hover:-translate-y-0.5 active:scale-[0.985]",
  );

  const body = (
    <>
      <span
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
        style={{ background: accent }}
      >
        <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-[16px] font-semibold leading-tight tracking-tight text-ink">{title}</span>
        <span className="text-[14px] leading-snug text-ink-secondary">{text}</span>
        <span className="mt-0.5 text-[13px] font-semibold" style={{ color: ink }}>
          {detail}
        </span>
      </span>
      {href && (
        <ArrowUpRight
          className="h-4 w-4 shrink-0 text-ink-tertiary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
          strokeWidth={1.5}
          aria-hidden
        />
      )}
    </>
  );

  return href ? (
    <Link href={href} className={className} style={style}>
      {body}
    </Link>
  ) : (
    <div className={className} style={style}>
      {body}
    </div>
  );
}
