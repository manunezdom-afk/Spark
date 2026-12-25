import { limitMessage, type AiUsage } from "@/lib/spark/limits";

/** Cuánto queda hoy para hablar con Nova. */
export function UsageMeter({ usage }: { usage: AiUsage }) {
  const { left, limit } = usage;
  return (
    <div className="rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-soft md:p-6">
      <p className="text-[15px] text-ink">
        {left === 0 ? (
          limitMessage(usage)
        ) : (
          <>
            Te quedan <strong className="font-semibold">{left}</strong> de {limit} respuestas de Nova.
          </>
        )}
      </p>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-black/[0.06]">
        <div className="h-full rounded-full bg-gradient-spark" style={{ width: `${(left / limit) * 100}%` }} />
      </div>
      <p className="mt-3 text-[14px] text-ink-secondary">
        Una sesión usa entre dos y seis. De memoria, Completar y las tarjetas no gastan ninguna, y mañana se renuevan.
      </p>
    </div>
  );
}
