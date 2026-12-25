import Link from "next/link";

import { DeleteSessionButton } from "@/components/sessions/DeleteSessionButton";
import { SessionList } from "@/components/sessions/SessionList";

import type { SparkLearningSession, TopicInfo } from "@/modules/spark/types";

const VISIBLE = 2;

/** Sesiones que quedaron a medias y no están en el plan de hoy: las últimas y el enlace al resto. */
export function OpenSessions({
  sessions,
  topics,
}: {
  sessions: SparkLearningSession[];
  topics: TopicInfo[];
}) {
  if (!sessions.length) return null;
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold tracking-tight text-ink">Quedaron a medias</h2>
        {sessions.length > 1 && <DeleteOpenSessions />}
      </div>
      <SessionList sessions={sessions.slice(0, VISIBLE)} topics={topics} deletable />
      {sessions.length > VISIBLE && (
        <Link
          href="/sessions"
          className="hit-area mt-3 inline-block text-[14px] font-medium text-ink-secondary hover:text-ink"
        >
          Ver las {sessions.length}
        </Link>
      )}
    </section>
  );
}

export function DeleteOpenSessions() {
  return (
    <DeleteSessionButton
      target={{ status: "active" }}
      title="¿Borrar todas las sesiones a medias?"
      description="Se borra lo que respondiste en ellas. Tus temas, tarjetas y resultados no cambian."
      className="rounded-full px-3 py-1.5 text-[13px] font-medium text-ink-secondary transition-colors hover:bg-black/[0.04] hover:text-ink"
    >
      Borrar todas
    </DeleteSessionButton>
  );
}
