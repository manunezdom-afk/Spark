import Link from "next/link";
import { redirect } from "next/navigation";
import { History } from "lucide-react";

import { getSessions, getTopics } from "@/lib/spark/queries";
import { getSupabaseServerClient } from "@/lib/supabase/server";

import { DeleteOpenSessions } from "@/components/dashboard/OpenSessions";
import { EmptyState } from "@/components/layout/EmptyState";
import { ProgressHeader } from "@/components/layout/ProgressHeader";
import { SessionList } from "@/components/sessions/SessionList";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sesiones" };

const PAGE_SIZE = 30;

interface PageProps {
  searchParams: Promise<{ ver?: string }>;
}

export default async function SessionsPage({ searchParams }: PageProps) {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const [sessions, topics] = await Promise.all([getSessions(db, user.id), getTopics(db, user.id)]);
  const open = sessions.filter((s) => s.status === "active");
  const completed = sessions.filter((s) => s.status === "completed");
  const visible = Math.max(PAGE_SIZE, Number((await searchParams).ver) || 0);

  return (
    <div className="mx-auto w-full max-w-5xl animate-fade-up px-4 py-6 md:p-12">
      <ProgressHeader description="Todo lo que has entrenado y lo que quedó a medias." />
      <div className="flex flex-col gap-8">
        {open.length > 0 && (
          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-[17px] font-semibold tracking-tight text-ink">Quedaron a medias</h2>
              {open.length > 1 && <DeleteOpenSessions />}
            </div>
            <SessionList sessions={open} topics={topics} deletable />
          </section>
        )}
        {completed.length > 0 && (
          <section>
            <h2 className="mb-3 text-[17px] font-semibold tracking-tight text-ink">Terminadas</h2>
            <SessionList sessions={completed.slice(0, visible)} topics={topics} deletable />
            {completed.length > visible && (
              <Button asChild variant="outline" className="mt-4">
                <Link href={`/sessions?ver=${visible + PAGE_SIZE}`} scroll={false}>
                  Ver más
                </Link>
              </Button>
            )}
          </section>
        )}
        {!sessions.length && (
          <EmptyState
            Icon={History}
            title="Aquí verás cada sesión"
            description="Con su nota y el comentario de Nova, para volver cuando quieras."
            action={
              <Button asChild variant="spark" size="lg">
                <Link href="/sessions/new">Empezar la primera</Link>
              </Button>
            }
          />
        )}
      </div>
    </div>
  );
}
