import { DAILY_AI_LIMIT } from "@/lib/spark/limits";

/** Cuánto queda hoy para hablar con Nova. */
export function UsageMeter({ used }: { used: number }) {
  const left = Math.max(0, DAILY_AI_LIMIT - used);
  return (
    <div className="rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-soft md:p-6">
      <p className="text-[15px] text-ink">
        {left === 0 ? (
          "Llegaste al límite de hoy."
        ) : (
          <>
            Te quedan <strong className="font-semibold">{left}</strong> de {DAILY_AI_LIMIT} respuestas de Nova.
          </>
        )}
      </p>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-black/[0.06]">
        <div className="h-full rounded-full bg-gradient-spark" style={{ width: `${(left / DAILY_AI_LIMIT) * 100}%` }} />
      </div>
      <p className="mt-3 text-[14px] text-ink-secondary">
        Una sesión usa unas seis. Repasar tarjetas no gasta ninguna, y mañana se renuevan.
      </p>
    </div>
  );
}
