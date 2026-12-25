import Link from "next/link";
import { Hourglass } from "lucide-react";

import { isLow, limitMessage, NOVA_DOWN_MESSAGE, type AiUsage } from "@/lib/spark/limits";
import type { NovaAccess } from "@/lib/spark/nova-access";
import { cn } from "@/lib/utils/cn";

const LINK = "font-semibold underline underline-offset-4";

/** Avisa antes de empezar si Nova no está o quedan pocas respuestas, y qué hacer sin ella. */
export function UsageNotice({
  nova: { usage, away },
  className,
}: {
  nova: NovaAccess;
  className?: string;
}) {
  if (!away && !isLow(usage)) return null;
  const unlimited = away && usage.left > 0;
  return (
    <p
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[14px] leading-relaxed text-amber-950",
        className,
      )}
    >
      <Hourglass className="mt-0.5 h-[18px] w-[18px] shrink-0 text-amber-700" strokeWidth={1.5} aria-hidden />
      <span>
        {unlimited ? NOVA_DOWN_MESSAGE : remaining(usage)}{" "}
        {usage.guest && !unlimited && (
          <>
            <Link href="/login" className={LINK}>
              Crear una cuenta
            </Link>{" "}
            te da más.{" "}
          </>
        )}
        <Link href="/sessions/new?engine=recall" className={LINK}>
          De memoria
        </Link>
        ,{" "}
        <Link href="/sessions/new?engine=cloze" className={LINK}>
          Completar
        </Link>{" "}
        y las{" "}
        <Link href="/flashcards" className={LINK}>
          tarjetas
        </Link>{" "}
        {unlimited ? "funcionan igual" : "no gastan ninguna"}.
      </span>
    </p>
  );
}

function remaining(usage: AiUsage): string {
  const { left } = usage;
  if (left === 0) return limitMessage(usage);
  return `Te ${left === 1 ? "queda una respuesta" : `quedan ${left} respuestas`} de Nova por hoy. Una sesión usa entre dos y seis.`;
}
