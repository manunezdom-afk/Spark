import { redirect } from "next/navigation";

import { getNovaAccess } from "@/lib/spark/nova-access";
import { getTopicOptions, requestedTopics } from "@/lib/spark/topic-options";
import { getSupabaseServerClient } from "@/lib/supabase/server";

import { UsageNotice } from "@/components/account/UsageNotice";
import { PageHeader } from "@/components/layout/PageHeader";
import { SessionSetup } from "@/components/setup/SessionSetup";
import { TryExampleButton } from "@/components/training/TryExampleButton";

import { ENGINE_TOPIC_LIMITS, METHOD_ENGINES } from "@/modules/spark/engines/catalog";

export const dynamic = "force-dynamic";
export const metadata = { title: "Entrenar" };

interface PageProps {
  searchParams: Promise<{ engine?: string; topic?: string | string[] }>;
}

export default async function NewSessionPage({ searchParams }: PageProps) {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const [options, nova] = await Promise.all([
    getTopicOptions(db, user.id),
    getNovaAccess(db, user),
  ]);
  const engine = METHOD_ENGINES.find((e) => e === params.engine) ?? null;
  const { min, max } = ENGINE_TOPIC_LIMITS[engine ?? "bridge_builder"];
  const requested = requestedTopics(params.topic, options, max);
  // Sin elección previa entran los que más lo necesitan: se empieza con un toque.
  const suggested = options.slice(0, engine ? min : 1).map((o) => o.topic.id);

  return (
    <div className="mx-auto w-full max-w-3xl animate-fade-up px-4 py-6 md:p-12">
      <PageHeader title="Entrenar" description="Elige un tema y cómo quieres pensarlo." />
      <UsageNotice nova={nova} className="mb-6" />
      <SessionSetup
        options={options}
        initialTopics={requested.length ? requested : suggested}
        initialEngine={engine}
        withoutNova={nova.out}
      />
      {!options.length && (
        <div className="mt-8">
          <TryExampleButton withoutNova={nova.out} />
        </div>
      )}
    </div>
  );
}
