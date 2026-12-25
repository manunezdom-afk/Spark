"use client";

import type { CSSProperties } from "react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils/cn";
import { hexToRgba } from "@/lib/utils/color";

import {
  ENGINE_LABELS,
  METHOD_DESCRIPTIONS,
  METHOD_GROUPS,
  methodDetail,
  type MethodEngine,
} from "@/modules/spark/engines/catalog";
import { getEngineTheme } from "@/modules/spark/engines/themes";

/** El que más conviene primero; los demás, según para qué sirven. */
export function MethodPicker({
  value,
  recommended,
  onChange,
}: {
  value: MethodEngine;
  recommended: MethodEngine | null;
  onChange: (engine: MethodEngine) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Método" className="flex flex-col gap-6">
      {recommended && (
        <MethodOption
          engine={recommended}
          active={recommended === value}
          forYou
          onPick={() => onChange(recommended)}
        />
      )}
      <div className="grid gap-6 md:grid-cols-3 md:gap-4">
        {METHOD_GROUPS.map(({ purpose, engines }) => (
          <div key={purpose}>
            <h3 className="mb-2.5 text-[15px] font-semibold tracking-tight text-ink-secondary">
              {purpose}
            </h3>
            <div className="flex flex-col gap-2.5">
              {engines.map(
                (engine) =>
                  engine !== recommended && (
                    <MethodOption
                      key={engine}
                      engine={engine}
                      active={engine === value}
                      onPick={() => onChange(engine)}
                    />
                  ),
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function MethodOption({
  engine,
  active,
  forYou = false,
  onPick,
}: {
  engine: MethodEngine;
  active: boolean;
  /** El recomendado: va solo y a lo ancho. */
  forYou?: boolean;
  onPick: () => void;
}) {
  const { Icon, accent, ink } = getEngineTheme(engine);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onPick}
      className={cn(
        "flex w-full items-start gap-3.5 rounded-3xl border-2 p-4 text-left transition-colors",
        !forYou && "md:flex-col md:gap-3",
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
          {forYou && (
            <span
              className="rounded-full px-2 py-0.5 text-[12px] font-semibold"
              style={{ background: hexToRgba(accent, 0.14), color: ink }}
            >
              Para ti
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-[14px] leading-snug text-ink-secondary">
          {METHOD_DESCRIPTIONS[engine]}
        </span>
        <span className="mt-1 block text-[13px] font-medium" style={{ color: ink }}>
          {methodDetail(engine)}
        </span>
      </span>
    </button>
  );
}
