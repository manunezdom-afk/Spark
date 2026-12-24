import { redirect } from "next/navigation";

import { buildDecks } from "@/lib/spark/cards";
import { getCardInfos } from "@/lib/spark/queries";
import { getTopicOptions } from "@/lib/spark/topic-options";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { dayEnd } from "@/lib/time/days";
import { getUserTimeZone } from "@/lib/time/user-zone";

import { PageHeader } from "@/components/layout/PageHeader";
import { DemoNotice } from "@/components/topics/DemoNotice";
import { NewTopicDialog } from "@/components/topics/NewTopicDialog";
import { TopicCard } from "@/components/topics/TopicCard";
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
  const [options, cards, timeZone] = await Promise.all([
    getTopicOptions(db, user.id),
    getCardInfos(db, user.id),
    getUserTimeZone(),
  ]);
  const decks = buildDecks(cards, dayEnd(now, timeZone));

  return (
    <div className="mx-auto w-full max-w-5xl animate-fade-up px-4 py-6 md:p-12">
      <PageHeader
        title="Temas"
        description="Lo que estás aprendiendo. Primero, lo que más te necesita."
        action={<NewTopicDialog />}
      />
      {options.length ? (
        <>
          {options.every((o) => o.topic.is_demo) && <DemoNotice />}
          <ul className="grid gap-3 md:grid-cols-2">
            {options.map((option) => (
              <li key={option.topic.id}>
                <TopicCard
                  option={option}
                  cardsDue={decks.find((d) => d.topicId === option.topic.id)?.due ?? 0}
                  now={now}
                  timeZone={timeZone}
                />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="flex flex-col gap-4">
          <QuickStart title="Empieza con lo que tengas que estudiar" showIdeas />
          <TryExampleButton />
        </div>
      )}
    </div>
  );
}
