"use client";

import type { CSSProperties } from "react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils/cn";
import { hexToRgba } from "@/lib/utils/color";

import {
  ENGINE_DESCRIPTIONS,
  ENGINE_LABELS,
  METHOD_ENGINES,
  METHOD_MINUTES,
  usesNova,
  type MethodEngine,
} from "@/modules/spark/engines/catalog";
import { getEngineTheme } from "@/modules/spark/engines/themes";

export function MethodPicker({
  value,
  recommended,
  onChange,
}: {
  value: MethodEngine;
  recommended: MethodEngine | null;
  onChange: (engine: MethodEngine) => void;
}) {
  const others = METHOD_ENGINES.filter((engine) => engine !== recommended);
  const engines = recommended ? [recommended, ...others] : others;
  // Son siete en dos columnas: uno va a lo ancho para no dejar un hueco.
  const wide = recommended ?? engines[engines.length - 1];
  return (
    <div role="radiogroup" aria-label="Método" className="grid gap-2.5 sm:grid-cols-2">
      {engines.map((engine) => {
        const { Icon, accent, ink } = getEngineTheme(engine);
        const active = engine === value;
        return (
          <button
            key={engine}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(engine)}
            className={cn(
              "flex items-start gap-3.5 rounded-3xl border-2 p-4 text-left transition-colors",
              engine === wide && "sm:col-span-2",
              active
                ? "border-[color:var(--accent-line)] bg-[color:var(--accent-wash)]"
                : "border-black/[0.06] bg-white hover:border-black/[0.16]",
            )}
            style={
              {
                "--accent-line": accent,
                "--accent-wash": hexToRgba(accent, 0.07),
              } as CSSProperties
            }
          >
            <span
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
              style={
                active
                  ? { background: accent, color: "#fff" }
                  : { background: hexToRgba(accent, 0.12), color: ink }
              }
            >
              {active ? (
                <Check className="h-5 w-5" strokeWidth={1.5} aria-hidden />
              ) : (
                <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-[16px] font-semibold tracking-tight text-ink">
                  {ENGINE_LABELS[engine]}
                </span>
                {engine === recommended && (
                  <span
                    className="rounded-full px-2 py-0.5 text-[12px] font-semibold"
                    style={{ background: hexToRgba(accent, 0.14), color: ink }}
                  >
                    Para ti
                  </span>
                )}
              </span>
              <span className="mt-0.5 block text-[14px] leading-snug text-ink-secondary">
                {ENGINE_DESCRIPTIONS[engine]}
              </span>
              <span className="mt-1 block text-[13px] font-medium" style={{ color: ink }}>
                {METHOD_MINUTES[engine]} min
                {!usesNova(engine) && " · no gasta respuestas de Nova"}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
