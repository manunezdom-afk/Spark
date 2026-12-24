import { redirect } from "next/navigation";
import { CalendarDays } from "lucide-react";

import { firstName } from "@/lib/auth/first-name";
import {
  getAiUsage,
  getAllMastery,
  getDueFlashcardsCount,
  getErrorPatterns,
  getNextDeadline,
  getSessions,
  getTopics,
  getUserContext,
} from "@/lib/spark/queries";
import { buildStudyPlan } from "@/lib/spark/study-plan";
import { upcomingDates } from "@/lib/spark/user-context";
import { getStudyRhythm } from "@/lib/spark/weekly-stats";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { dayEnd, hourIn } from "@/lib/time/days";
import { formatDaysAhead } from "@/lib/time/relative";
import { getUserTimeZone } from "@/lib/time/user-zone";

import { DatesButton } from "@/components/account/DatesButton";
import { UsageNotice } from "@/components/account/UsageNotice";
import { OpenSessions } from "@/components/dashboard/OpenSessions";
import { WeekStrip } from "@/components/dashboard/WeekStrip";
import { MethodQuickCard } from "@/components/methods/MethodQuickCard";
import { DeleteSessionButton } from "@/components/sessions/DeleteSessionButton";
import { QuickStart } from "@/components/training/QuickStart";
import { StepHero } from "@/components/training/StepHero";
import { StepRow } from "@/components/training/StepRow";
import { TryExampleButton } from "@/components/training/TryExampleButton";

import { METHOD_ENGINES } from "@/modules/spark/engines/catalog";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hoy" };

export default async function TodayPage() {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const timeZone = await getUserTimeZone();
  const now = new Date();
  const [topics, mastery, errors, activeSessions, cardsDue, deadline, profile, rhythm, usage] =
    await Promise.all([
      getTopics(db, user.id),
      getAllMastery(db, user.id),
      getErrorPatterns(db, user.id, undefined, 100),
      getSessions(db, user.id, "active"),
      getDueFlashcardsCount(db, user.id, dayEnd(now, timeZone)),
      getNextDeadline(db, user.id, timeZone),
      getUserContext(db, user.id),
      getStudyRhythm(db, user.id, timeZone, now),
      getAiUsage(db, user),
    ]);

  const [next, ...later] = buildStudyPlan(
    {
      topics,
      mastery,
      errors,
      completed: rhythm.completed,
      activeSessions,
      cardsDue,
      deadline,
    },
    now,
    timeZone,
  );
  const inPlan = [next, ...later].flatMap((s) => (s?.kind === "link" ? (s.sessionId ?? []) : []));
  const otherSessions = activeSessions.filter((s) => !inPlan.includes(s.id));
  const name = firstName(user);

  return (
    <div className="mx-auto flex w-full max-w-5xl animate-fade-up flex-col gap-8 px-4 py-6 md:gap-10 md:p-12">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <p className="text-[14px] font-medium text-ink-secondary">{today(now, timeZone)}</p>
          <h1 className="mt-1 text-[32px] font-semibold leading-[1.1] tracking-tight text-ink md:text-[44px]">
            {greeting(hourIn(now, timeZone))}
            {name && (
              <>
                , <span className="text-brand-gradient">{name}</span>
              </>
            )}
          </h1>
        </div>
        <DatesButton
          dates={upcomingDates(profile?.active_projects ?? [], now, timeZone)}
          className="inline-flex h-11 max-w-full items-center gap-2 rounded-full border border-black/[0.08] bg-white px-4 text-[14px] font-medium text-ink-secondary shadow-soft transition-colors hover:text-ink"
        >
          <CalendarDays className="h-4 w-4 shrink-0 text-spark-deep" strokeWidth={1.5} />
          {deadline ? (
            <>
              <span className="truncate text-ink">{deadline.name ?? "Tu prueba"}</span>
              <span className="shrink-0">{formatDaysAhead(deadline.days)}</span>
            </>
          ) : (
            "¿Tienes una prueba pronto?"
          )}
        </DatesButton>
      </header>

      <UsageNotice usage={usage} />

      {next ? (
        <>
          <StepHero
            step={next}
            eyebrow="Lo mejor que puedes hacer ahora"
            aside={
              next.kind === "link" &&
              next.sessionId && (
                <DeleteSessionButton
                  target={{ id: next.sessionId }}
                  title="¿Borrar esta sesión?"
                  description="Se borra lo que respondiste en ella. No se puede deshacer."
                  className="rounded-full text-[14px] font-medium text-white/80 underline-offset-4 hover:text-white hover:underline"
                >
                  Descartar
                </DeleteSessionButton>
              )
            }
          />
          <QuickStart title="¿Quieres entrenar otra cosa?" />
        </>
      ) : (
        <div className="flex flex-col gap-4">
          <QuickStart title="¿Qué quieres entrenar hoy?" showIdeas />
          <TryExampleButton />
        </div>
      )}

      {later.length > 0 && (
        <section>
          <h2 className="mb-3 text-[17px] font-semibold tracking-tight text-ink">Después</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {later.map((step) => (
              <StepRow key={`${step.engine}-${step.title}`} step={step} />
            ))}
          </div>
        </section>
      )}

      <OpenSessions sessions={otherSessions} topics={topics} />

      <section>
        <h2 className="text-[17px] font-semibold tracking-tight text-ink">
          Elige cómo entrenar
        </h2>
        <p className="mb-4 mt-1 text-[14px] text-ink-secondary">
          Seis maneras de obligarte a pensar, no a releer.
        </p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {METHOD_ENGINES.map((engine, i) => (
            <MethodQuickCard key={engine} engine={engine} index={i} />
          ))}
        </div>
      </section>

      <WeekStrip rhythm={rhythm} />
    </div>
  );
}

function today(now: Date, timeZone?: string): string {
  const text = now.toLocaleDateString("es", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone,
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function greeting(hour: number): string {
  if (hour < 6) return "Hola";
  if (hour < 12) return "Buenos días";
  if (hour < 20) return "Buenas tardes";
  return "Buenas noches";
}
