import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, ChevronLeft, Layers } from "lucide-react";

import { cardStage, countStages, isDue, LOOSE_DECK } from "@/lib/spark/cards";
import { getDeckCards, getTopic } from "@/lib/spark/queries";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { dayEnd, daysUntil } from "@/lib/time/days";
import { formatDaysAhead } from "@/lib/time/relative";
import { getUserTimeZone } from "@/lib/time/user-zone";

import { AddCardsButton } from "@/components/flashcards/AddCardsButton";
import { CardList } from "@/components/flashcards/CardList";
import { NovaCardsButton } from "@/components/flashcards/NovaCardsButton";
import { StageBar } from "@/components/flashcards/StageBar";
import { EmptyState } from "@/components/layout/EmptyState";
import { Button } from "@/components/ui/button";

import type { SparkFlashcard } from "@/modules/spark/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tarjetas" };

export default async function DeckPage({ params }: { params: Promise<{ deck: string }> }) {
  const { deck } = await params;
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const topic = deck === LOOSE_DECK ? null : await getTopic(db, deck);
  if (deck !== LOOSE_DECK && (!topic || topic.user_id !== user.id || topic.is_archived)) notFound();

  const [cards, timeZone] = await Promise.all([
    getDeckCards(db, user.id, topic?.id ?? null),
    getUserTimeZone(),
  ]);
  const now = new Date();
  const until = dayEnd(now, timeZone);
  const due = cards.filter((c) => isDue(c, until)).length;
  const review = `/flashcards/review?topic=${deck}`;

  const returns = (card: SparkFlashcard) => {
    if (cardStage(card) === "nueva") return "Nueva";
    const days = daysUntil(new Date(card.next_review_at), now, timeZone);
    return days <= 0 ? "Toca hoy" : `Vuelve ${formatDaysAhead(days)}`;
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl animate-fade-up flex-col gap-6 px-4 py-6 md:gap-8 md:p-12">
      <div>
        <Link
          href="/flashcards"
          className="mb-5 inline-flex items-center gap-1 text-[14px] font-medium text-ink-secondary transition-colors hover:text-ink"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
          Repaso
        </Link>
        <h1 className="break-words text-[28px] font-semibold leading-[1.1] tracking-tight text-ink md:text-[40px]">
          {topic?.title ?? "Sin tema"}
        </h1>
        <p className="mt-2 text-[15px] text-ink-secondary">
          {[
            cards.length === 1 ? "1 tarjeta" : `${cards.length} tarjetas`,
            due > 0 && `${due} para hoy`,
          ]
            .filter(Boolean)
            .join(" · ")}
          {topic && (
            <>
              {" · "}
              <Link href={`/topics/${topic.id}`} className="font-medium text-spark-deep hover:underline">
                Ver el tema
              </Link>
            </>
          )}
        </p>
        {cards.length > 0 && <StageBar stages={countStages(cards)} className="mt-5 h-2.5" />}
      </div>

      {cards.length ? (
        <>
          <div className="flex flex-wrap items-center gap-2.5">
            {due > 0 && (
              <Button asChild variant="spark" size="lg">
                <Link href={review}>
                  Repasar {due}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
              </Button>
            )}
            {due < cards.length && (
              <Button asChild variant="outline" size={due ? "default" : "lg"}>
                <Link href={`${review}&modo=practica`}>Practicar todas</Link>
              </Button>
            )}
            <AddCardsButton topicId={topic?.id ?? null} />
            {topic && <NovaCardsButton topicId={topic.id} />}
          </div>
          <CardList
            cards={cards}
            returns={Object.fromEntries(cards.map((c) => [c.id, returns(c)]))}
          />
        </>
      ) : (
        <EmptyState
          Icon={Layers}
          title="Este mazo está vacío"
          description="Escribe tus tarjetas, pega una lista o deja que Nova las saque de tus apuntes."
          action={
            <div className="flex flex-col items-center gap-3 sm:flex-row">
              <AddCardsButton topicId={topic?.id ?? null} variant="spark" label="Agregar tarjetas" />
              {topic && <NovaCardsButton topicId={topic.id} />}
            </div>
          }
        />
      )}
    </div>
  );
}
