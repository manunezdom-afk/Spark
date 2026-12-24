import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Check, Layers } from "lucide-react";

import { buildDecks, CARD_STAGES, countStages, forecast } from "@/lib/spark/cards";
import { getCardInfos, getTopics } from "@/lib/spark/queries";
import { cardsStep } from "@/lib/spark/study-plan";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { dayEnd, dayKey, daysUntil } from "@/lib/time/days";
import { formatDaysAhead } from "@/lib/time/relative";
import { getUserTimeZone } from "@/lib/time/user-zone";
import { cn } from "@/lib/utils/cn";

import { AddCardsButton } from "@/components/flashcards/AddCardsButton";
import { DeckGrid } from "@/components/flashcards/DeckGrid";
import { Forecast } from "@/components/flashcards/Forecast";
import { STAGE_LOOK } from "@/components/flashcards/StageBar";
import { EmptyState } from "@/components/layout/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";
import { StepHero } from "@/components/training/StepHero";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Repaso" };

const PANEL = "rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-soft md:p-6";
const HEADING = "text-[17px] font-semibold tracking-tight text-ink";

export default async function DecksPage() {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const [cards, topics, timeZone] = await Promise.all([
    getCardInfos(db, user.id),
    getTopics(db, user.id),
    getUserTimeZone(),
  ]);
  const now = new Date();
  const decks = buildDecks(cards, dayEnd(now, timeZone));
  const due = decks.reduce((sum, deck) => sum + deck.due, 0);
  const stages = countStages(cards);
  const next = Math.min(...cards.map((c) => Date.parse(c.next_review_at)));
  const add = (
    <AddCardsButton
      topics={topics.map(({ id, title }) => ({ id, title }))}
      label="Agregar tarjetas"
    />
  );

  return (
    <div className="mx-auto w-full max-w-5xl animate-fade-up px-4 py-6 md:p-12">
      <PageHeader
        title="Repaso"
        description="Cada tarjeta vuelve justo antes de que la olvides."
        action={cards.length > 0 && add}
      />
      {!cards.length ? (
        <EmptyState
          Icon={Layers}
          title="Aquí vive lo que no quieres olvidar"
          description="Al terminar cada sesión, Nova prepara tarjetas con lo que más te costó. También puedes escribir las tuyas o pegar una lista."
          action={
            <div className="flex flex-col items-center gap-3 sm:flex-row">
              <Button asChild variant="spark">
                <Link href="/sessions/new">
                  Entrenar un tema
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
              </Button>
              {add}
            </div>
          }
        />
      ) : (
        <div className="flex flex-col gap-8 md:gap-10">
          {due > 0 ? (
            <StepHero step={cardsStep(due)} eyebrow="Para hoy" />
          ) : (
            <section className={cn(PANEL, "flex flex-col gap-5 sm:flex-row sm:items-center md:p-8")}>
              <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-spark text-white">
                <Check className="h-6 w-6" strokeWidth={1.5} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[22px] font-semibold leading-tight tracking-tight text-ink">
                  Estás al día
                </h2>
                <p className="mt-1 text-[15px] text-ink-secondary">
                  Las próximas vuelven {formatDaysAhead(daysUntil(new Date(next), now, timeZone))}.
                </p>
              </div>
              <Button asChild variant="outline">
                <Link href="/flashcards/review?modo=practica">Practicar igual</Link>
              </Button>
            </section>
          )}

          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section>
              <h2 className={cn(HEADING, "mb-3")}>Tus mazos</h2>
              <DeckGrid
                decks={decks}
                titles={Object.fromEntries(topics.map((t) => [t.id, t.title]))}
              />
            </section>
            <div className="flex flex-col gap-4">
              <section className={PANEL}>
                <h2 className={cn(HEADING, "mb-3")}>Lo que viene</h2>
                <Forecast counts={forecast(cards, now, timeZone)} today={dayKey(now, timeZone)} />
              </section>
              <section className={PANEL}>
                <h2 className={cn(HEADING, "mb-4")}>Tu memoria</h2>
                <dl className="flex flex-col gap-3.5">
                  {[...CARD_STAGES].reverse().map((stage) => (
                    <div key={stage} className="flex items-center gap-3">
                      <span aria-hidden className={cn("h-3 w-6 rounded-full", STAGE_LOOK[stage].bar)} />
                      <dt className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold leading-tight text-ink">
                          {STAGE_LOOK[stage].label}
                        </span>
                        <span className="text-[13px] text-ink-secondary">{STAGE_LOOK[stage].hint}</span>
                      </dt>
                      <dd className="text-[20px] font-semibold tracking-tight text-ink">{stages[stage]}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
