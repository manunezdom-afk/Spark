import Link from "next/link";
import { ArrowRight, Trash2 } from "lucide-react";

import { sessionHref } from "@/lib/spark/study-plan";
import { formatRelativeTime } from "@/lib/time/relative";
import { hexToRgba } from "@/lib/utils/color";

import { GradeChip } from "@/components/ui/grade-chip";

import { ENGINE_LABELS } from "@/modules/spark/engines/catalog";
import { getEngineTheme } from "@/modules/spark/engines/themes";
import type { SparkLearningSession, SparkTopic } from "@/modules/spark/types";

import { DeleteSessionButton } from "./DeleteSessionButton";

/** Sesiones en una lista: de qué fue cada una, cuándo y cómo quedó. */
export function SessionList({
  sessions,
  topics,
  deletable = false,
}: {
  sessions: SparkLearningSession[];
  /** Sin temas (en la ficha de uno), el título de cada fila es el método. */
  topics?: SparkTopic[];
  deletable?: boolean;
}) {
  return (
    <ul className="flex flex-col divide-y divide-black/[0.05] rounded-3xl border border-black/[0.06] bg-white/80 shadow-soft">
      {sessions.map((session) => {
        const { Icon, accent, ink } = getEngineTheme(session.engine);
        const method = ENGINE_LABELS[session.engine];
        const when = formatRelativeTime(session.ended_at ?? session.started_at);
        const names = topics?.filter((t) => session.topic_ids.includes(t.id)).map((t) => t.title);
        return (
          <li key={session.id} className="flex items-center gap-1">
            <Link
              href={sessionHref(session)}
              className="group flex min-w-0 flex-1 items-center gap-3 p-4"
            >
              <span
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                style={{ background: hexToRgba(accent, 0.12), color: ink }}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium text-ink">
                  {names ? names.join(" · ") || "Tema borrado" : method}
                </span>
                <span className="line-clamp-2 text-[13px] leading-snug text-ink-secondary">
                  {names ? `${method} · ${when}` : when}
                </span>
              </span>
              {session.status === "completed" && session.score !== null ? (
                <GradeChip score={session.score} />
              ) : (
                <span className="shrink-0 text-[13px] font-semibold text-spark-deep">Continuar</span>
              )}
              <ArrowRight
                className="hidden h-4 w-4 shrink-0 text-ink-tertiary transition-transform group-hover:translate-x-0.5 sm:block"
                strokeWidth={1.5}
                aria-hidden
              />
            </Link>
            {deletable && (
              <DeleteSessionButton
                target={{ id: session.id }}
                title="¿Borrar esta sesión?"
                description="Se borra lo que respondiste en ella. No se puede deshacer."
                label="Borrar sesión"
                className="mr-3 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-ink-tertiary transition-colors hover:bg-rose-50 hover:text-rose-700"
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.5} />
              </DeleteSessionButton>
            )}
          </li>
        );
      })}
    </ul>
  );
}
