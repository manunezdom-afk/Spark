import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils/cn";
import { hexToRgba } from "@/lib/utils/color";

import { getEngineTheme } from "@/modules/spark/engines/themes";
import type { LearningEngine } from "@/modules/spark/types";

export interface Move {
  /** Etiqueta que lee Nova al principio del mensaje: «[Defender]». */
  tag: string;
  hint: string;
  Icon: LucideIcon;
}

/** Elegir cómo responder antes de escribir el porqué. */
export function MoveChooser<T extends Move>({
  engine,
  legend,
  moves,
  value,
  narrow = false,
  disabled,
  onChange,
}: {
  engine: LearningEngine;
  legend: string;
  moves: readonly T[];
  /** null: todavía no eligió. */
  value: T | null;
  /** Vive en media columna: dos por fila aunque la pantalla sea ancha. */
  narrow?: boolean;
  disabled?: boolean;
  onChange: (move: T) => void;
}) {
  const theme = getEngineTheme(engine);
  return (
    <fieldset disabled={disabled} className="min-w-0 disabled:opacity-60">
      <legend className="mb-2 text-[13px] font-semibold text-ink-secondary">{legend}</legend>
      <div className={cn("grid grid-cols-2 gap-2", !narrow && "lg:grid-cols-4")}>
        {moves.map((move) => {
          const active = move.tag === value?.tag;
          const Icon = move.Icon;
          return (
            <label
              key={move.tag}
              className={cn(
                "flex cursor-pointer flex-col gap-1 rounded-2xl border p-3 transition-all duration-200",
                "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                active ? "shadow-soft" : "border-black/[0.08] bg-white hover:border-black/[0.16]",
              )}
              style={
                active
                  ? {
                      borderColor: hexToRgba(theme.accent, 0.55),
                      background: hexToRgba(theme.accent, 0.08),
                    }
                  : undefined
              }
            >
              <input
                type="radio"
                name={legend}
                value={move.tag}
                checked={active}
                onChange={() => onChange(move)}
                className="sr-only"
              />
              <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} style={{ color: theme.accent }} />
                {move.tag}
              </span>
              <span className="text-[12px] leading-snug text-ink-secondary">{move.hint}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Mensaje que recibe Nova: la jugada elegida y, debajo, el argumento. */
export function withMove(move: Move, text: string): string {
  return `[${move.tag}]\n${text}`;
}
