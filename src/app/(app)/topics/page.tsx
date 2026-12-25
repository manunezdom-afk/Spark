import { redirect } from "next/navigation";

import { buildDecks } from "@/lib/spark/cards";
import { getNovaAccess } from "@/lib/spark/nova-access";
import { getCardInfos } from "@/lib/spark/queries";
import { cardsStep, methodsFor, trainStep, type StudyStep, type TopicOption } from "@/lib/spark/study-plan";
import { getTopicOptions } from "@/lib/spark/topic-options";
import { nextReviewLabel, topicNeed } from "@/lib/spark/topic-status";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { dayEnd } from "@/lib/time/days";
import { getUserTimeZone } from "@/lib/time/user-zone";

import { PageHeader } from "@/components/layout/PageHeader";
import { ClearExamplesButton } from "@/components/topics/ClearExamplesButton";
import { NewTopicDialog } from "@/components/topics/NewTopicDialog";
import type { TopicItem } from "@/components/topics/TopicCard";
import { TopicLibrary } from "@/components/topics/TopicLibrary";
import { QuickStart } from "@/components/training/QuickStart";
import { TryExampleButton } from "@/components/training/TryExampleButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Temas" };

export default async function TopicsPage() {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const now = new Date();
  const [options, cards, timeZone, nova] = await Promise.all([
    getTopicOptions(db, user.id),
    getCardInfos(db, user.id),
    getUserTimeZone(),
    getNovaAccess(db, user),
  ]);
  const decks = buildDecks(cards, dayEnd(now, timeZone));

  const toItem = (option: TopicOption): TopicItem => {
    const { topic, level, due, nextReview } = option;
    const cardsDue = decks.find((d) => d.topicId === topic.id)?.due ?? 0;
    const isNew = level.sessions === 0;
    const need = topicNeed(option);
    const cardsNote = cardsDue && `${cardsDue} ${cardsDue === 1 ? "tarjeta" : "tarjetas"} para hoy`;
    let step: StudyStep | null = null;
    if (isNew || due || level.openErrors) {
      step = trainStep(topic, methodsFor(option, nova.out)[0]);
    } else if (cardsDue) {
      step = cardsStep(cardsDue, { topicId: topic.id });
    }
    return {
      id: topic.id,
      title: topic.title,
      subject: topic.category ?? (topic.kairos_subject_id ? "Kairos" : null),
      color: topic.kairos_subject_id ? (topic.kairos_color ?? "#A78BFA") : null,
      score: isNew ? null : level.score,
      note: isNew
        ? cardsNote || null
        : [need, cardsNote].filter(Boolean).join(" · ") ||
          (nextReview && nextReviewLabel(nextReview, now, timeZone)),
      urgent: !isNew && (need !== null || cardsDue > 0),
      step,
    };
  };

  const own = options.filter((o) => !o.topic.is_demo).map(toItem);
  const examples = options.filter((o) => o.topic.is_demo).map(toItem);
  const urgent = own.filter((t) => t.urgent);
  const groups = [
    { title: "Te necesitan hoy", topics: urgent },
    { title: "Sin entrenar", topics: own.filter((t) => t.score === null) },
    { title: "Al día", topics: own.filter((t) => t.score !== null && !t.urgent) },
    { title: "Ejemplos para probar", topics: examples, action: <ClearExamplesButton /> },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl animate-fade-up px-4 py-6 md:p-12">
      <PageHeader
        title="Temas"
        description={describe(own.length, urgent.length)}
        action={<NewTopicDialog />}
      />
      {options.length ? (
        <TopicLibrary groups={groups} />
      ) : (
        <div className="flex flex-col gap-4">
          <QuickStart title="Empieza con lo que tengas que estudiar" showIdeas />
          <TryExampleButton />
        </div>
      )}
    </div>
  );
}

function describe(total: number, urgent: number): string {
  if (!total) return "Lo que estás aprendiendo, y cuánto dominas de cada cosa.";
  if (!urgent) return "Nada te espera hoy. Buen momento para empezar algo nuevo.";
  return urgent === 1
    ? `De tus ${total} temas, 1 te necesita hoy.`
    : `De tus ${total} temas, ${urgent} te necesitan hoy.`;
}
