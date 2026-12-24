import { notFound, redirect } from "next/navigation";

import { getSession, getSessionTurns, getTopicsByIds } from "@/lib/spark/queries";
import { isTest, sessionHref } from "@/lib/spark/study-plan";
import { getSupabaseServerClient } from "@/lib/supabase/server";

import { MethodRenderer } from "@/components/session/MethodRenderer";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sesión" };

type RouteParams = { params: Promise<{ id: string }> };

export default async function SessionPage({ params }: RouteParams) {
  const { id } = await params;
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const session = await getSession(db, id);
  if (!session || session.user_id !== user.id) notFound();
  // Las terminadas se ven en su resultado y las pruebas tienen pantalla propia.
  const finished = session.status === "completed" && session.score !== null;
  if (finished || isTest(session.engine)) redirect(sessionHref(session));

  const [turns, topics] = await Promise.all([
    getSessionTurns(db, id),
    getTopicsByIds(db, session.topic_ids),
  ]);

  return <MethodRenderer session={session} topics={topics} initialTurns={turns} />;
}
