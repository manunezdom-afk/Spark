import { cn } from "@/lib/utils/cn";

/** Dónde cae cada valor, en porcentaje del ancho y del alto. */
export function trendPoints(values: number[], [low, high]: [number, number]) {
  const span = high - low || 1;
  return values.map((value, i) => ({
    x: values.length > 1 ? (i / (values.length - 1)) * 100 : 50,
    y: 100 - ((value - low) / span) * 100,
  }));
}

/**
 * La línea de un puntaje en el tiempo. Se estira al tamaño de su caja sin
 * deformar el trazo; los puntos van aparte, para que sigan siendo redondos.
 */
export function TrendLine({
  values,
  domain,
  className,
}: {
  values: number[];
  domain: [number, number];
  className?: string;
}) {
  const points = trendPoints(values, domain);
  const line = points.map(({ x, y }) => `${x},${y}`).join(" ");
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden
      className={cn("absolute inset-0 h-full w-full overflow-visible", className)}
    >
      <polygon points={`0,100 ${line} 100,100`} className="fill-spark/10" />
      <polyline
        points={line}
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        className="stroke-spark-deep"
      />
    </svg>
  );
}

/** Un punto de la línea, con un borde que lo separa de ella. */
export function TrendDot({ x, y, className }: { x: number; y: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-spark-deep",
        className,
      )}
      style={{ left: `${x}%`, top: `${y}%` }}
    />
  );
}
