import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowUpRight, ChevronLeft } from "lucide-react";

import { isDue } from "@/lib/spark/cards";
import { kairosSubjectUrl } from "@/lib/spark/ecosystem";
import { getTopicMaterials } from "@/lib/spark/kairos-bridge";
import { masteryHistory } from "@/lib/spark/mastery";
import { getNovaAccess } from "@/lib/spark/nova-access";
import {
  getCardInfos,
  getErrorPatterns,
  getMasteryStates,
  getSessions,
  getTopic,
} from "@/lib/spark/queries";
import {
  cardsStep,
  deckStep,
  endsWithoutNova,
  methodsFor,
  rankTopics,
  recallStep,
  resumeStep,
  stepKey,
  trainStep,
  type StudyStep,
} from "@/lib/spark/study-plan";
import { nextReviewLabel, topicStage } from "@/lib/spark/topic-status";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { dayEnd } from "@/lib/time/days";
import { formatDay } from "@/lib/time/relative";
import { getUserTimeZone } from "@/lib/time/user-zone";

import { ErrorPatternList } from "@/components/errors/ErrorPatternList";
import { MasteryRing } from "@/components/mastery/MasteryRing";
import { MasteryChart } from "@/components/progress/MasteryChart";
import { SessionList } from "@/components/sessions/SessionList";
import { DeleteTopicButton } from "@/components/topics/DeleteTopicButton";
import { EditTopicButton } from "@/components/topics/EditTopicButton";
import { TopicCards } from "@/components/topics/TopicCards";
import { TopicNotes } from "@/components/topics/TopicNotes";
import { StepHero } from "@/components/training/StepHero";
import { StepRow } from "@/components/training/StepRow";

import { ENGINE_LABELS } from "@/modules/spark/engines/catalog";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tema" };

const ACTION_CLASS =
  "rounded-full px-3 py-1.5 text-[14px] font-medium text-ink-secondary transition-colors hover:bg-black/[0.05]";

/** Las sesiones que caben en el gráfico sin amontonarse en un teléfono. */
const CHART_SESSIONS = 12;

export default async function TopicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const topic = await getTopic(db, id);
  if (!topic || topic.user_id !== user.id || topic.is_archived) notFound();

  const now = new Date();
  const [timeZone, mastery, errors, allSessions, cards, materials, nova] = await Promise.all([
    getUserTimeZone(),
    getMasteryStates(db, user.id, [id]),
    getErrorPatterns(db, user.id, [id], 50),
    getSessions(db, user.id),
    getCardInfos(db, user.id, id),
    getTopicMaterials(db, user.id, topic.source_note_ids),
    getNovaAccess(db, user),
  ]);
  const sessions = allSessions.filter((s) => s.topic_ids.includes(id));
  const completed = sessions.filter((s) => s.status === "completed");
  const [{ level, due, nextReview }] = rankTopics(
    { topics: [topic], mastery, errors, completed },
    now,
    timeZone,
  );
  const history = masteryHistory(id, level, completed)
    .points.slice(-CHART_SESSIONS)
    .map((point) => ({ ...point, day: formatDay(point.at, timeZone) }));
  const today = dayEnd(now, timeZone);
  const cardsDue = cards.filter((c) => isDue(c, today)).length;

  // La página ya es del tema: cada paso se titula con su método.
  const methods = methodsFor({ topic, level, due }, nova.out).map((choice) => ({
    ...trainStep(topic, choice),
    title: ENGINE_LABELS[choice.engine],
  }));
  const open = sessions.find(
    (s) => s.status === "active" && (!nova.out || endsWithoutNova(s.engine)),
  );
  const [next, ...others]: StudyStep[] = [
    ...(open ? [{ ...resumeStep(open, [topic]), title: ENGINE_LABELS[open.engine] }] : []),
    ...methods,
  ];
  const suggested = [next, ...others].some((step) => step.engine === "recall");
  const test: StudyStep = {
    kind: "link",
    title: "Hazte una prueba",
    reason: "Preguntas nuevas con nota y corrección.",
    cta: "Crear",
    href: `/tests/new?topic=${id}`,
    minutes: null,
    engine: "test_alternativas",
  };
  const also: StudyStep[] = [
    cardsDue ? cardsStep(cardsDue, { topicId: id }) : nova.out && deckStep(topic),
    ...others,
    !suggested && recallStep(topic),
    !nova.out && test,
  ].filter((step) => step !== false);

  const facts = [
    topicStage(level),
    level.sessions > 0 && `${level.sessions} ${level.sessions === 1 ? "sesión" : "sesiones"}`,
    due || cardsDue
      ? "Le toca repaso"
      : nextReview && nextReviewLabel(nextReview, now, timeZone),
  ];

  return (
    <div className="mx-auto flex w-full max-w-5xl animate-fade-up flex-col gap-8 px-4 py-6 md:gap-10 md:p-12">
      <div>
        <div className="mb-5 flex items-center justify-between gap-3">
          <Link
            href="/topics"
            className="inline-flex items-center gap-1 text-[14px] font-medium text-ink-secondary transition-colors hover:text-ink"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
            Temas
          </Link>
          <div className="flex items-center gap-1">
            <EditTopicButton topic={topic} className={`${ACTION_CLASS} hover:text-ink`}>
              Editar
            </EditTopicButton>
            <DeleteTopicButton topic={topic} className={`${ACTION_CLASS} hover:text-rose-700`}>
              Borrar
            </DeleteTopicButton>
          </div>
        </div>
        <header className="flex items-center gap-5 md:gap-7">
          <MasteryRing score={level.sessions ? level.score : null} size={88} />
          <div className="min-w-0">
            {(topic.is_demo || topic.category) && (
              <p className="text-[14px] font-medium text-ink-secondary">
                {topic.is_demo ? "Ejemplo" : topic.category}
              </p>
            )}
            <h1 className="mt-0.5 break-words text-[28px] font-semibold leading-[1.1] tracking-tight text-ink md:text-[40px]">
              {topic.title}
            </h1>
            <p className="mt-1.5 text-[15px] text-ink-secondary">{facts.filter(Boolean).join(" · ")}</p>
            {topic.kairos_subject_id && (
              <a
                href={kairosSubjectUrl(topic.kairos_subject_id)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-flex items-center gap-1.5 text-[14px] font-medium text-ink-secondary hover:text-ink"
              >
                <span
                  aria-hidden
                  className="h-2 w-2 rounded-full"
                  style={{ background: topic.kairos_color ?? "#A78BFA" }}
                />
                Ver en Kairos
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
              </a>
            )}
          </div>
        </header>
      </div>

      <StepHero step={next} eyebrow={open ? "Sigue donde quedaste" : "Lo mejor para este tema ahora"} />

      <section>
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-[17px] font-semibold tracking-tight text-ink">También puedes</h2>
          <Link
            href={`/sessions/new?topic=${id}`}
            className="shrink-0 text-[14px] font-semibold text-spark-deep hover:underline"
          >
            Ver todos los métodos
          </Link>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {also.map((step) => (
            <StepRow key={stepKey(step)} step={step} />
          ))}
        </div>
      </section>

      {history.length > 1 && <MasteryChart points={history} />}

      {errors.length > 0 && (
        <section>
          <h2 className="mb-3 text-[17px] font-semibold tracking-tight text-ink">Errores por corregir</h2>
          <ErrorPatternList errors={errors} />
        </section>
      )}

      <TopicCards topic={topic} cards={cards} until={today} fromKairos={materials.length > 0} />

      <TopicNotes topic={topic} materials={materials} />

      {completed.length > 0 && (
        <section>
          <h2 className="mb-3 text-[17px] font-semibold tracking-tight text-ink">Lo que has hecho</h2>
          <SessionList sessions={completed.slice(0, 6)} />
        </section>
      )}
    </div>
  );
}
