"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Search } from "lucide-react";

import { cardStage } from "@/lib/spark/cards";
import { cn } from "@/lib/utils/cn";
import { plainText } from "@/lib/utils/text";

import type { SparkFlashcard } from "@/modules/spark/types";

import { EditCardDialog, toastRemoved } from "./EditCardDialog";
import { STAGE_LOOK } from "./StageBar";

/** Con menos tarjetas, el buscador estorba más de lo que ayuda. */
const SEARCH_FROM = 8;

/** Las tarjetas de un mazo. Tocar una la abre para corregirla o borrarla. */
export function CardList({
  cards,
  returns,
}: {
  cards: SparkFlashcard[];
  /** Cuándo vuelve cada una, ya en palabras y en la hora de la persona. */
  returns: Record<string, string>;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<SparkFlashcard | null>(null);
  const wanted = plainText(query);
  const shown = cards.filter((c) => plainText(`${c.front} ${c.back}`).includes(wanted));

  return (
    <div>
      {cards.length >= SEARCH_FROM && (
        <label className="mb-3 flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white px-4 focus-within:border-spark/60">
          <Search className="h-[18px] w-[18px] shrink-0 text-ink-tertiary" strokeWidth={1.5} aria-hidden />
          <span className="sr-only">Buscar en este mazo</span>
          <input
            type="search"
            value={query}
            placeholder="Buscar en este mazo"
            onChange={(e) => setQuery(e.target.value)}
            className="h-12 w-full bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-tertiary"
          />
        </label>
      )}
      {shown.length ? (
        <ul className="divide-y divide-black/[0.05] overflow-hidden rounded-3xl border border-black/[0.06] bg-white/80 shadow-soft">
          {shown.map((card) => {
            const look = STAGE_LOOK[cardStage(card)];
            return (
              <li key={card.id}>
                <button
                  type="button"
                  onClick={() => setEditing(card)}
                  className="group flex w-full items-start gap-4 p-4 text-left transition-colors hover:bg-white md:px-5"
                >
                  <span aria-hidden className={cn("mt-[7px] h-2.5 w-2.5 shrink-0 rounded-full", look.bar)} />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-3 break-words text-[15px] font-semibold leading-snug text-ink">
                      {card.front}
                    </span>
                    <span className="mt-1 line-clamp-2 whitespace-pre-line break-words text-[14px] leading-snug text-ink-secondary">
                      {card.back}
                    </span>
                    <span className="mt-1.5 block text-[13px] text-ink-tertiary">{returns[card.id]}</span>
                  </span>
                  <Pencil
                    className="mt-1 h-4 w-4 shrink-0 text-ink-tertiary group-hover:text-ink"
                    strokeWidth={1.5}
                    aria-label="Editar"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-8 text-center text-[15px] text-ink-secondary">
          Ninguna tarjeta dice «{query.trim()}».
        </p>
      )}
      {editing && (
        <EditCardDialog
          card={editing}
          onClose={() => setEditing(null)}
          onSaved={() => router.refresh()}
          onRemoved={(card) => {
            router.refresh();
            toastRemoved(card, () => router.refresh());
          }}
        />
      )}
    </div>
  );
}
