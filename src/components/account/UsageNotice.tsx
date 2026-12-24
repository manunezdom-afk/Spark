import Link from "next/link";
import { Hourglass } from "lucide-react";

import { DAILY_AI_LIMIT, LOW_AI_USES } from "@/lib/spark/limits";
import { cn } from "@/lib/utils/cn";

/** Avisa antes de empezar cuando quedan pocas respuestas de Nova, o ninguna. */
export function UsageNotice({ used, className }: { used: number; className?: string }) {
  const left = Math.max(0, DAILY_AI_LIMIT - used);
  if (left > LOW_AI_USES) return null;
  return (
    <p
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[14px] leading-relaxed text-amber-950",
        className,
      )}
    >
      <Hourglass className="mt-0.5 h-[18px] w-[18px] shrink-0 text-amber-700" strokeWidth={1.5} aria-hidden />
      <span>
        {left === 0
          ? "Ya usaste las respuestas de Nova de hoy. Mañana se renuevan."
          : `Te ${left === 1 ? "queda una respuesta" : `quedan ${left} respuestas`} de Nova por hoy. Una sesión usa unas seis.`}{" "}
        <Link href="/flashcards/review" className="font-semibold underline underline-offset-4">
          Repasar tarjetas
        </Link>{" "}
        no gasta ninguna.
      </span>
    </p>
  );
}
