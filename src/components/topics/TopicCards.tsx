import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { countStages, deckHref, isDue, type CardInfo } from "@/lib/spark/cards";

import { AddCardsButton } from "@/components/flashcards/AddCardsButton";
import { NovaCardsButton } from "@/components/flashcards/NovaCardsButton";
import { StageBar } from "@/components/flashcards/StageBar";

import type { SparkTopic } from "@/modules/spark/types";

import { ImportCardsButton } from "./ImportCardsButton";

/** Las tarjetas de un tema: cuántas hay, cómo van y cómo sumar más. */
export function TopicCards({
  topic,
  cards,
  until,
  fromKairos,
}: {
  topic: SparkTopic;
  cards: CardInfo[];
  /** Fin del día de la persona. */
  until: Date;
  /** Tiene apuntes de Kairos de donde sacarlas sin Nova. */
  fromKairos: boolean;
}) {
  const due = cards.filter((c) => isDue(c, until)).length;
  return (
    <section>
      <h2 className="mb-3 text-[17px] font-semibold tracking-tight text-ink">Tarjetas</h2>
      <div className="flex flex-col gap-5 rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-soft">
        {cards.length ? (
          <Link href={deckHref(topic.id)} className="group flex flex-col gap-3">
            <span className="flex items-center justify-between gap-3">
              <span className="text-[16px] font-semibold tracking-tight text-ink">
                {cards.length} {cards.length === 1 ? "tarjeta" : "tarjetas"}
                <span className="font-normal text-ink-secondary">
                  {due > 0 ? ` · ${due} para hoy` : " · al día"}
                </span>
              </span>
              <ArrowRight
                className="h-5 w-5 shrink-0 text-ink-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-ink"
                strokeWidth={1.5}
                aria-label="Ver las tarjetas"
              />
            </span>
            <StageBar stages={countStages(cards)} />
          </Link>
        ) : (
          <p className="text-[15px] leading-relaxed text-ink-secondary">
            Preguntas cortas que vuelven justo antes de que las olvides. Escríbelas tú, pega una lista
            o pídeselas a Nova.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <AddCardsButton topicId={topic.id} size="sm" />
          <NovaCardsButton topicId={topic.id} size="sm" />
          {fromKairos && <ImportCardsButton topicId={topic.id} />}
        </div>
      </div>
    </section>
  );
}
