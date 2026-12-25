import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { RotateCcw, Target } from "lucide-react";

import { getNovaAccess } from "@/lib/spark/nova-access";
import { getSession } from "@/lib/spark/queries";
import { getSessionResult } from "@/lib/spark/session-result";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getUserTimeZone } from "@/lib/time/user-zone";

import { ResultLayout } from "@/components/results/ResultLayout";
import { TestReview } from "@/components/results/TestReview";

import type { TestQuestionsPayload } from "@/modules/spark/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Resultado" };

type RouteParams = { params: Promise<{ sessionId: string }> };

export default async function TestResultsPage({ params }: RouteParams) {
  const { sessionId } = await params;
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const session = await getSession(db, sessionId);
  if (!session || session.user_id !== user.id) notFound();
  if (session.status !== "completed") redirect(`/tests/${sessionId}/take`);

  const [timeZone, nova] = await Promise.all([getUserTimeZone(), getNovaAccess(db, user)]);
  const result = await getSessionResult(db, session, { timeZone, withoutNova: nova.out });
  const test = result.turns.find((t) => t.payload?.type === "test_questions")
    ?.payload as TestQuestionsPayload | undefined;
  const answers = result.payload?.type === "test_result" ? result.payload.question_results : [];
  const correct = answers.filter((a) => a.correct).length;
  const topicQuery = result.topics.map((t) => `topic=${t.id}`).join("&");

  return (
    <ResultLayout
      session={session}
      result={result}
      score={session.score ?? 0}
      chips={
        answers.length
          ? [
              {
                icon: <Target className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />,
                text: `${correct} de ${answers.length} correctas`,
              },
            ]
          : []
      }
      repeat={
        <Link
          href={`/tests/new?${topicQuery}`}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-ink transition-colors hover:bg-black/[0.05]"
        >
          <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
          Hacer otra prueba
        </Link>
      }
    >
      {test && <TestReview testType={test.test_type} questions={test.questions} results={answers} />}
    </ResultLayout>
  );
}
