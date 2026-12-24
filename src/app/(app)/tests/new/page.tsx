import { redirect } from "next/navigation";

import { checkRateLimit } from "@/lib/spark/queries";
import { getTopicOptions, requestedTopics } from "@/lib/spark/topic-options";
import { getSupabaseServerClient } from "@/lib/supabase/server";

import { UsageNotice } from "@/components/account/UsageNotice";
import { PageHeader } from "@/components/layout/PageHeader";
import { TestSetup } from "@/components/setup/TestSetup";

import { ENGINE_TOPIC_LIMITS } from "@/modules/spark/engines/catalog";

export const dynamic = "force-dynamic";
export const metadata = { title: "Nueva prueba" };

interface PageProps {
  searchParams: Promise<{ topic?: string | string[] }>;
}

export default async function NewTestPage({ searchParams }: PageProps) {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const [options, usage] = await Promise.all([
    getTopicOptions(db, user.id),
    checkRateLimit(db, user.id),
  ]);
  const requested = requestedTopics(
    (await searchParams).topic,
    options,
    ENGINE_TOPIC_LIMITS.test_alternativas.max,
  );

  return (
    <div className="mx-auto w-full max-w-3xl animate-fade-up px-4 py-6 md:p-12">
      <PageHeader
        title="Nueva prueba"
        description="Nova escribe las preguntas y te corrige. Es la forma más honesta de saber cuánto sabes."
      />
      <UsageNotice used={usage.current} className="mb-6" />
      <TestSetup
        options={options}
        initialTopics={requested.length ? requested : options.slice(0, 1).map((o) => o.topic.id)}
      />
    </div>
  );
}
