import { hexToRgba } from "@/lib/utils/color";

import { getEngineTheme } from "@/modules/spark/engines/themes";
import type { LearningEngine } from "@/modules/spark/types";

export interface Phases {
  labels: readonly string[];
  /** Etapa actual, desde 0. Igual a `labels.length` cuando ya terminó. */
  current: number;
  /** Dato real de la sesión: «Promedio 68», «2 marcadas». */
  badge?: string | null;
}

/** En qué etapa va la sesión y cuántas faltan. */
export function PhaseHUD({ engine, phases }: { engine: LearningEngine; phases: Phases }) {
  const theme = getEngineTheme(engine);
  const { labels, current, badge } = phases;
  const done = current >= labels.length;
  const step = Math.min(current, labels.length - 1);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3 text-[12px]">
        <span className="font-semibold" style={{ color: theme.ink }}>
          {done ? "Completado" : `${step + 1} de ${labels.length} · ${labels[step]}`}
        </span>
        {badge && <span className="font-medium text-ink-secondary">{badge}</span>}
      </div>
      <div
        className="flex gap-1.5"
        role="progressbar"
        aria-label="Avance de la sesión"
        aria-valuemin={0}
        aria-valuemax={labels.length}
        aria-valuenow={Math.min(current, labels.length)}
      >
        {labels.map((label, i) => (
          <span
            key={label}
            className="h-1.5 flex-1 rounded-full transition-colors duration-500"
            style={{
              background:
                i < current
                  ? theme.accent
                  : i === current
                    ? hexToRgba(theme.accent, 0.4)
                    : "rgba(0,0,0,0.07)",
            }}
          />
        ))}
      </div>
    </div>
  );
}
