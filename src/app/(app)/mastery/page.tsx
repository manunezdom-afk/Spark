import Link from "next/link";
import { redirect } from "next/navigation";
import { TrendingUp } from "lucide-react";

import { countStages } from "@/lib/spark/cards";
import { readProgress, type Climb, type Progress } from "@/lib/spark/mastery";
import { getNovaAccess } from "@/lib/spark/nova-access";
import { getAllMastery, getCardInfos, getErrorPatterns, getTopics } from "@/lib/spark/queries";
import { methodsFor, rankTopics, trainStep } from "@/lib/spark/study-plan";
import { topicNeed, topicStage } from "@/lib/spark/topic-status";
import { getStudyRhythm } from "@/lib/spark/weekly-stats";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getUserTimeZone } from "@/lib/time/user-zone";

import { EmptyState } from "@/components/layout/EmptyState";
import { ProgressHeader } from "@/components/layout/ProgressHeader";
import { Consistency } from "@/components/progress/Consistency";
import { MasteryLadder } from "@/components/progress/MasteryLadder";
import { ProgressHero } from "@/components/progress/ProgressHero";
import { Rises } from "@/components/progress/Rises";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Progreso" };

/** Contra qué se compara: cómo ibas hace un mes. */
const PERIOD = 30 * 86_400_000;

export default async function ProgressPage() {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const now = new Date();
  const timeZone = await getUserTimeZone();
  const [topics, mastery, errors, cards, rhythm, nova] = await Promise.all([
    getTopics(db, user.id),
    getAllMastery(db, user.id),
    getErrorPatterns(db, user.id, undefined, 200),
    getCardInfos(db, user.id),
    getStudyRhythm(db, user.id, timeZone, now),
    getNovaAccess(db, user),
  ]);
  const options = rankTopics({ topics, mastery, errors, completed: rhythm.completed }, now, timeZone);
  const progress = readProgress(options, rhythm.completed, new Date(now.getTime() - PERIOD));
  const { climb, firm, firmBefore, rises } = progress;
  const firmCards = countStages(cards).firme;

  return (
    <div className="mx-auto w-full max-w-5xl animate-fade-up px-4 py-6 md:p-12">
      <ProgressHeader description="Un tema sube de escalón según cómo respondas, no según cuánto leas." />
      {options.some((o) => o.level.sessions > 0) ? (
        <div className="flex flex-col gap-10 md:gap-12">
          <ProgressHero
            title={headline(progress, options.length)}
            next={climb ? whatsNext(climb) : "Todos están en lo más alto. Los repasos los mantienen ahí."}
            average={progress.average}
            facts={[
              ...(firm > firmBefore
                ? [{ kind: "rise" as const, text: `${firm - firmBefore} más que hace un mes` }]
                : []),
              ...(firmCards
                ? [{ kind: "cards" as const, text: `${firmCards} de ${cards.length} tarjetas firmes` }]
                : []),
            ]}
            step={climb && trainStep(climb.option.topic, methodsFor(climb.option, nova.out)[0])}
          />
          <section>
            <h2 className="mb-5 text-[17px] font-semibold tracking-tight text-ink">Tus temas, por escalón</h2>
            <MasteryLadder
              topics={options.map((option) => ({
                id: option.topic.id,
                title: option.topic.title,
                stage: topicStage(option.level),
                score: option.level.sessions ? option.level.score : null,
                need: topicNeed(option),
              }))}
            />
          </section>
          {rises.length > 0 && (
            <section>
              <h2 className="mb-4 text-[17px] font-semibold tracking-tight text-ink">
                Lo que más subió este mes
              </h2>
              <Rises rises={rises} />
            </section>
          )}
          <section>
            <h2 className="mb-4 text-[17px] font-semibold tracking-tight text-ink">Tu constancia</h2>
            <Consistency rhythm={rhythm} />
          </section>
        </div>
      ) : (
        <EmptyState
          Icon={TrendingUp}
          title="Tu mapa empieza con la primera sesión"
          description="Cada tema sube de «Empezando» a «Dominado» según cómo respondas, no según cuánto leas."
          action={
            <Button asChild variant="spark" size="lg">
              <Link href="/sessions/new">Entrenar ahora</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}

function headline({ firm }: Progress, total: number): string {
  if (!firm) return "Vas por tu primer tema firme";
  if (firm === total) return total === 1 ? "Tu tema ya está firme" : "Todos tus temas están firmes";
  return firm === 1
    ? `1 de tus ${total} temas ya está firme`
    : `${firm} de tus ${total} temas ya están firmes`;
}

function whatsNext({ option, to, grade, missing }: Climb): string {
  const { title } = option.topic;
  if (grade > 100) {
    return `Lo más cerca de subir es «${title}»: le ${missing === 1 ? "falta 1 punto" : `faltan ${missing} puntos`} para llegar a ${to}.`;
  }
  return `Con ${grade} o más en tu próxima sesión, «${title}» pasa a ${to}.`;
}
