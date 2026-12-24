import { cn } from "@/lib/utils/cn";

const RADIUS = 20;
const LENGTH = 2 * Math.PI * RADIUS;

/** El dominio de un tema, de 0 a 100. Punteado si nunca se entrenó. */
export function MasteryRing({
  score,
  size = 52,
  className,
}: {
  score: number | null;
  size?: number;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={score === null ? "Sin entrenar" : `Dominio: ${score} de 100`}
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
        <circle
          cx="24"
          cy="24"
          r={RADIUS}
          fill="none"
          stroke={score === null ? "rgba(0,0,0,0.18)" : "rgba(255,138,76,0.18)"}
          strokeWidth={score === null ? 1.5 : 5}
          strokeDasharray={score === null ? "4 4" : undefined}
        />
        {score !== null && score > 0 && (
          <circle
            cx="24"
            cy="24"
            r={RADIUS}
            fill="none"
            stroke="#FF8A4C"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={LENGTH}
            strokeDashoffset={LENGTH * (1 - score / 100)}
          />
        )}
      </svg>
      <span
        aria-hidden
        className={cn("font-semibold leading-none", score === null ? "text-ink-tertiary" : "text-ink")}
        style={{ fontSize: size * 0.29 }}
      >
        {score ?? "0"}
      </span>
    </span>
  );
}
