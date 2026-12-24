import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { deckHref, type Deck } from "@/lib/spark/cards";

import { StageBar } from "./StageBar";

/** Los mazos: uno por tema, con lo que toca hoy y lo que ya está firme. */
export function DeckGrid({ decks, titles }: { decks: Deck[]; titles: Record<string, string> }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {decks.map((deck) => (
        <li key={deck.topicId ?? "sin-tema"}>
          <Link
            href={deckHref(deck.topicId)}
            className="group flex h-full flex-col gap-4 rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-black/[0.10] hover:bg-white hover:shadow-lift"
          >
            <span className="flex items-start justify-between gap-3">
              <span className="min-w-0">
                <span className="line-clamp-2 break-words text-[16px] font-semibold leading-snug tracking-tight text-ink">
                  {(deck.topicId && titles[deck.topicId]) || "Sin tema"}
                </span>
                <span className="mt-1 block text-[14px] text-ink-secondary">
                  {deck.total} {deck.total === 1 ? "tarjeta" : "tarjetas"}
                </span>
              </span>
              {deck.due > 0 ? (
                <span className="shrink-0 rounded-full bg-spark-soft px-3 py-1 text-[13px] font-semibold text-[#B4521D]">
                  {deck.due} hoy
                </span>
              ) : (
                <ArrowRight
                  className="mt-0.5 h-5 w-5 shrink-0 text-ink-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-ink"
                  strokeWidth={1.5}
                  aria-hidden
                />
              )}
            </span>
            <StageBar stages={deck.stages} className="mt-auto" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
