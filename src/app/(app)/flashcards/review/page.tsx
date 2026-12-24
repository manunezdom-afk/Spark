import Link from "next/link";
import { redirect } from "next/navigation";
import { Layers } from "lucide-react";

import { getDueFlashcards, getNextFlashcardDate, getTopics } from "@/lib/spark/queries";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { daysUntil } from "@/lib/time/days";
import { formatDaysAhead } from "@/lib/time/relative";
import { getUserTimeZone } from "@/lib/time/user-zone";

import { FlashcardReview } from "@/components/flashcards/FlashcardReview";
import { EmptyState } from "@/components/layout/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Repaso" };

/** Más de esto en una sentada cansa y se aprende peor. */
const BATCH = 30;

interface PageProps {
  searchParams: Promise<{ topic?: string }>;
}

export default async function ReviewPage({ searchParams }: PageProps) {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const [due, topics] = await Promise.all([
    getDueFlashcards(db, user.id, (await searchParams).topic),
    getTopics(db, user.id),
  ]);
  const next = due.length ? null : await getNextFlashcardDate(db, user.id);
  const days = next === null ? null : daysUntil(new Date(next), new Date(), await getUserTimeZone());

  return (
    <div className="mx-auto w-full max-w-2xl animate-fade-up px-4 py-6 md:p-12">
      <PageHeader title="Repaso" />
      {due.length ? (
        <FlashcardReview
          // Al seguir con la próxima tanda se empieza de cero.
          key={due[0].id}
          cards={due.slice(0, BATCH)}
          remaining={Math.max(0, due.length - BATCH)}
          topicTitles={Object.fromEntries(topics.map((t) => [t.id, t.title]))}
        />
      ) : (
        <EmptyState
          Icon={Layers}
          title={days === null ? "Tus tarjetas nacen de tus sesiones" : "No te toca nada por ahora"}
          description={
            days === null
              ? "Al terminar cada sesión, Nova prepara tarjetas con lo que más te costó y te las muestra justo antes de que las olvides."
              : `Tus próximas tarjetas vuelven ${formatDaysAhead(days)}.`
          }
          action={
            <Button asChild variant="spark" size="lg">
              <Link href="/sessions/new">Entrenar un tema</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}
