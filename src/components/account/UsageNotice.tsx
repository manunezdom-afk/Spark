import Link from "next/link";
import { Hourglass } from "lucide-react";

import { isLow, limitMessage, type AiUsage } from "@/lib/spark/limits";
import { cn } from "@/lib/utils/cn";

const LINK = "font-semibold underline underline-offset-4";

/** Avisa antes de empezar cuando quedan pocas respuestas de Nova, o ninguna. */
export function UsageNotice({ usage, className }: { usage: AiUsage; className?: string }) {
  if (!isLow(usage)) return null;
  const { left, guest } = usage;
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
          ? limitMessage(usage)
          : `Te ${left === 1 ? "queda una respuesta" : `quedan ${left} respuestas`} de Nova por hoy. Una sesión usa unas seis.`}{" "}
        {guest ? (
          <>
            <Link href="/login" className={LINK}>
              Crear una cuenta
            </Link>{" "}
            {left > 0 && "te da más."}
          </>
        ) : (
          <>
            <Link href="/flashcards/review" className={LINK}>
              Repasar tarjetas
            </Link>{" "}
            no gasta ninguna.
          </>
        )}
      </span>
    </p>
  );
}
