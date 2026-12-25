import { notFound, redirect } from "next/navigation";

import { makeBlanks } from "@/lib/spark/cloze";
import { getSession, getSessionTurns } from "@/lib/spark/queries";
import { getSessionTopics } from "@/lib/spark/session-topics";
import { isTest, sessionHref } from "@/lib/spark/study-plan";
import { getTopicIdeas } from "@/lib/spark/topic-ideas";
import { getSupabaseServerClient } from "@/lib/supabase/server";

import { ClozeExperience } from "@/components/session/experiences/ClozeExperience";
import { RecallExperience } from "@/components/session/experiences/RecallExperience";
import { MethodRenderer } from "@/components/session/MethodRenderer";

import { usesNova } from "@/modules/spark/engines/catalog";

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
    getSessionTopics(db, session),
  ]);

  // De memoria y Completar no conversan con Nova: salen de los apuntes del tema.
  if (!usesNova(session.engine)) {
    const [topic] = topics;
    if (!topic) notFound();
    const ideas = await getTopicIdeas(db, session, topic);
    return session.engine === "cloze" ? (
      <ClozeExperience session={session} topic={topic} blanks={makeBlanks(ideas, topic.title)} />
    ) : (
      <RecallExperience
        session={session}
        topic={topic}
        ideas={ideas}
        written={turns.findLast((t) => t.role === "user")?.content ?? null}
      />
    );
  }
  // La pantalla no necesita los apuntes: los lee el servidor en cada turno.
  return (
    <MethodRenderer
      session={session}
      topics={topics.map((topic) => ({ ...topic, summary: null }))}
      initialTurns={turns}
    />
  );
}
