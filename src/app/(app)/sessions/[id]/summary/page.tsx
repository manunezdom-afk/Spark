import { notFound, redirect } from "next/navigation";

import { getNovaAccess } from "@/lib/spark/nova-access";
import { getSession } from "@/lib/spark/queries";
import { getSessionResult } from "@/lib/spark/session-result";
import { isTest } from "@/lib/spark/study-plan";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getUserTimeZone } from "@/lib/time/user-zone";

import { RepeatSessionButton } from "@/components/results/RepeatSessionButton";
import { ResultLayout } from "@/components/results/ResultLayout";

import { isOffered } from "@/modules/spark/engines/catalog";

export const dynamic = "force-dynamic";
export const metadata = { title: "Resultado" };

type RouteParams = { params: Promise<{ id: string }> };

export default async function SessionSummaryPage({ params }: RouteParams) {
  const { id } = await params;
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const session = await getSession(db, id);
  if (!session || session.user_id !== user.id) notFound();
  if (session.status !== "completed" || session.score === null) redirect(`/sessions/${id}`);
  if (isTest(session.engine)) redirect(`/tests/${id}/results`);

  const [timeZone, nova] = await Promise.all([getUserTimeZone(), getNovaAccess(db, user)]);
  const result = await getSessionResult(db, session, { timeZone, withoutNova: nova.out });
  // Repetir necesita un método que siga y los mismos temas.
  const canRepeat =
    isOffered(session.engine) && result.topics.length === session.topic_ids.length;

  return (
    <ResultLayout
      session={session}
      result={result}
      score={session.score}
      repeat={canRepeat && <RepeatSessionButton session={session} />}
    />
  );
}
