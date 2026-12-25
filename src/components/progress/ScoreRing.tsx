import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

const RADIUS = 52;
const LENGTH = 2 * Math.PI * RADIUS;

/** Un puntaje de 0 a 100 en grande, blanco sobre el degradado de una tarjeta principal. */
export function ScoreRing({
  value,
  label,
  className,
  children,
}: {
  value: number;
  /** Lo mismo, dicho para quien no lo ve. */
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("relative shrink-0", className)} role="img" aria-label={label}>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
        <circle
          cx="60"
          cy="60"
          r={RADIUS}
          fill="rgba(255,255,255,0.10)"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="9"
        />
        {value > 0 && (
          <circle
            cx="60"
            cy="60"
            r={RADIUS}
            fill="none"
            stroke="#fff"
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={LENGTH}
            strokeDashoffset={LENGTH * (1 - value / 100)}
          />
        )}
      </svg>
      <span aria-hidden className="absolute inset-0 flex flex-col items-center justify-center">
        {children}
      </span>
    </div>
  );
}
