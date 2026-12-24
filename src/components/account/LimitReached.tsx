"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight, Hourglass } from "lucide-react";

import { GUEST_LIMIT_MESSAGE } from "@/lib/spark/limits";

import { Button } from "@/components/ui/button";

/** Se acabaron las respuestas de Nova: qué hacer ahora, en vez de reintentar. */
export function LimitReached({ message }: { message: string }) {
  const guest = message === GUEST_LIMIT_MESSAGE;
  const ref = useRef<HTMLDivElement>(null);
  // En el teléfono aparece debajo de lo que se estaba escribiendo.
  useEffect(() => ref.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }), []);
  return (
    <div
      ref={ref}
      role="alert"
      className="flex scroll-mb-6 flex-col gap-4 rounded-3xl border border-amber-200 bg-amber-50 p-5 text-left sm:flex-row sm:items-center sm:justify-between md:p-6"
    >
      <div className="flex items-start gap-3 text-[15px] leading-relaxed text-amber-950">
        <Hourglass className="mt-1 h-5 w-5 shrink-0 text-amber-700" strokeWidth={1.5} aria-hidden />
        <p>{message}</p>
      </div>
      <Button asChild className="shrink-0">
        <Link href={guest ? "/login" : "/flashcards/review"}>
          {guest ? "Crear una cuenta" : "Repasar tarjetas"}
          <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
        </Link>
      </Button>
    </div>
  );
}
