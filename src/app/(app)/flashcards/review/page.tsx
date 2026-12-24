import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, Layers } from "lucide-react";

import { deckHref, LOOSE_DECK } from "@/lib/spark/cards";
import { getReviewCards, getTopics } from "@/lib/spark/queries";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { dayEnd } from "@/lib/time/days";
import { getUserTimeZone } from "@/lib/time/user-zone";

import { FlashcardReview } from "@/components/flashcards/FlashcardReview";
import { EmptyState } from "@/components/layout/EmptyState";
import { Button } from "@/components/ui/button";

import type { SparkFlashcard } from "@/modules/spark/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Repaso" };

/** Más de esto en una sentada cansa y se aprende peor. */
const BATCH = 30;

interface PageProps {
  /** `modo=practica` trae también las que aún no tocan. */
  searchParams: Promise<{ topic?: string; modo?: string }>;
}

export default async function ReviewPage({ searchParams }: PageProps) {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const { topic, modo } = await searchParams;
  const practice = modo === "practica";
  const topicId = topic === LOOSE_DECK ? null : topic;
  const until = dayEnd(new Date(), await getUserTimeZone());
  const [cards, topics] = await Promise.all([
    getReviewCards(db, user.id, { until, topicId, ahead: practice ? BATCH : undefined }),
    getTopics(db, user.id),
  ]);
  const back = topicId === undefined ? "/flashcards" : deckHref(topicId);

  return (
    <div className="mx-auto w-full max-w-2xl animate-fade-up px-4 py-6 md:p-12">
      <h1 className="sr-only">{practice ? "Práctica" : "Repaso"}</h1>
      <Link
        href={back}
        className="mb-5 inline-flex items-center gap-1 text-[14px] font-medium text-ink-secondary transition-colors hover:text-ink"
      >
        <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
        {topicId === undefined ? "Repaso" : "Volver al mazo"}
      </Link>
      {cards.length ? (
        <FlashcardReview
          // Al seguir con la próxima tanda se empieza de cero.
          key={cards[0].id}
          cards={shuffle(cards.slice(0, BATCH))}
          remaining={Math.max(0, cards.length - BATCH)}
          topicTitles={Object.fromEntries(topics.map((t) => [t.id, t.title]))}
          dueUntil={practice ? until.toISOString() : undefined}
          back={back}
        />
      ) : (
        <EmptyState
          Icon={Layers}
          title={practice ? "Todavía no hay tarjetas aquí" : "No te toca nada por ahora"}
          description={
            practice
              ? "Agrega las tuyas o entrena un tema para que Nova las prepare."
              : "Cada tarjeta vuelve sola cuando estés por olvidarla."
          }
          action={
            <Button asChild variant="spark" size="lg">
              <Link href={back}>Ver tus tarjetas</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}

/** Mezcladas se recuerdan mejor: el orden no da la respuesta. */
function shuffle(cards: SparkFlashcard[]): SparkFlashcard[] {
  const mixed = [...cards];
  for (let i = mixed.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return mixed;
}
