import Link from "next/link";
import { redirect } from "next/navigation";
import { Bug, Check, ShieldCheck } from "lucide-react";

import { getErrorPatterns, getResolvedErrorPatterns, getTopics } from "@/lib/spark/queries";
import { trainStep } from "@/lib/spark/study-plan";
import { getSupabaseServerClient } from "@/lib/supabase/server";

import { ErrorPatternList } from "@/components/errors/ErrorPatternList";
import { EmptyState } from "@/components/layout/EmptyState";
import { ProgressHeader } from "@/components/layout/ProgressHeader";
import { StepRow } from "@/components/training/StepRow";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Errores" };

export default async function ErrorsPage() {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const [errors, resolved, topics] = await Promise.all([
    getErrorPatterns(db, user.id, undefined, 200),
    getResolvedErrorPatterns(db, user.id),
    getTopics(db, user.id),
  ]);
  // Primero el tema con más errores.
  const groups = topics
    .map((topic) => ({ topic, errors: errors.filter((e) => e.topic_id === topic.id) }))
    .filter((g) => g.errors.length)
    .sort((a, b) => b.errors.length - a.errors.length);
  const loose = errors.filter((e) => !topics.some((t) => t.id === e.topic_id));

  return (
    <div className="mx-auto w-full max-w-5xl animate-fade-up px-4 py-6 md:p-12">
      <ProgressHeader description="Lo que se te ha escapado. Corregirlo es lo que más te hace subir." />
      <div className="flex flex-col gap-10">
        {groups.map(({ topic, errors: list }) => (
          <section key={topic.id} className="flex flex-col gap-3">
            <h2 className="text-[19px] font-semibold tracking-tight text-ink">
              <Link href={`/topics/${topic.id}`} className="hover:underline">
                {topic.title}
              </Link>
            </h2>
            <StepRow
              step={{
                ...trainStep(topic, {
                  engine: "debugger",
                  reason: "Nova te pone trampas justo donde fallaste.",
                }),
                title: list.length === 1 ? "Corrige este error" : `Corrige estos ${list.length} errores`,
              }}
              emphasis
            />
            <ErrorPatternList errors={list} />
          </section>
        ))}
        {loose.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-[19px] font-semibold tracking-tight text-ink">De otros temas</h2>
            <ErrorPatternList errors={loose} />
          </section>
        )}
        {!errors.length && (
          <EmptyState
            Icon={resolved.length ? ShieldCheck : Bug}
            title={resolved.length ? "No te queda ningún error por corregir" : "Aquí se juntan tus errores"}
            description={
              resolved.length
                ? "Los que aparezcan en tus próximas sesiones llegarán aquí."
                : "Cuando Nova detecte algo que confundes, lo guarda aquí para que lo entrenes después."
            }
            action={
              <Button asChild variant="spark" size="lg">
                <Link href="/sessions/new?engine=debugger">Cazar errores</Link>
              </Button>
            }
          />
        )}
        {resolved.length > 0 && (
          <section>
            <h2 className="mb-3 text-[17px] font-semibold tracking-tight text-ink">Superados</h2>
            <ul className="flex flex-col gap-2.5">
              {resolved.map((error) => (
                <li key={error.id} className="flex items-start gap-2.5 text-[15px] leading-snug text-ink-secondary">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" strokeWidth={1.5} aria-hidden />
                  {error.description}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
