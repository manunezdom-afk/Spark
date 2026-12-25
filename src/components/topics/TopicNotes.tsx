import { ArrowUpRight, BookOpen, ChevronDown, PencilLine } from "lucide-react";

import { kairosSessionUrl } from "@/lib/spark/ecosystem";
import { cn } from "@/lib/utils/cn";

import { RichText } from "@/components/ui/rich-text";

import { currentPart, type NotesPart } from "@/modules/spark/material";
import type { SparkTopic, TopicMaterial } from "@/modules/spark/types";

import { EditTopicButton } from "./EditTopicButton";

/** De dónde saca Nova las preguntas: lo que trajo a Spark y lo escrito en Kairos. */
export function TopicNotes({
  topic,
  materials,
  done,
}: {
  topic: SparkTopic;
  materials: TopicMaterial[];
  /** Sesiones terminadas del tema, sin las pruebas: cada una trabajó una parte. */
  done: number;
}) {
  if (!topic.summary && !materials.length) {
    return (
      <EditTopicButton
        topic={topic}
        className="flex w-full items-center gap-4 rounded-3xl border-2 border-dashed border-black/[0.12] p-5 text-left transition-colors hover:border-spark/60 hover:bg-white/60"
      >
        <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-spark-soft text-spark-deep">
          <PencilLine className="h-5 w-5" strokeWidth={1.5} aria-hidden />
        </span>
        <span>
          <span className="block text-[16px] font-semibold tracking-tight text-ink">Agrega tus apuntes</span>
          <span className="mt-0.5 block text-[14px] leading-snug text-ink-secondary">
            Pégalos o sube un PDF, Word o PowerPoint. Nova preguntará sobre lo que viste en clase, no sobre
            el tema en general.
          </span>
        </span>
      </EditTopicButton>
    );
  }

  const part = currentPart(topic.summary, done);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[17px] font-semibold tracking-tight text-ink">Tus apuntes</h2>
      {part && <Parts part={part} />}
      {topic.summary && (
        <details className="group rounded-3xl border border-black/[0.06] bg-white/80 shadow-soft">
          <summary className="flex cursor-pointer list-none items-start gap-3 rounded-3xl p-5 [&::-webkit-details-marker]:hidden">
            <span className="line-clamp-2 min-w-0 flex-1 text-[15px] leading-relaxed text-ink group-open:hidden">
              {topic.summary.slice(0, 400).replace(/^#+\s*/gm, "")}
            </span>
            <span className="hidden flex-1 text-[15px] font-semibold text-ink group-open:block">
              Texto completo
            </span>
            <ChevronDown
              className="mt-0.5 h-5 w-5 shrink-0 text-ink-tertiary transition-transform group-open:rotate-180"
              strokeWidth={1.5}
              aria-hidden
            />
          </summary>
          <RichText
            text={topic.summary}
            className="max-h-[60vh] overflow-y-auto px-5 pb-5 text-[15px] text-ink"
          />
        </details>
      )}
      {materials.length > 0 && topic.kairos_subject_id && (
        <ul className="flex max-h-[420px] flex-col divide-y divide-black/[0.05] overflow-y-auto rounded-3xl border border-black/[0.06] bg-white/80 shadow-soft">
          {materials.map((note) => (
            <li key={note.id}>
              <a
                href={kairosSessionUrl(topic.kairos_subject_id!, note.id)}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3 p-4"
                style={{ paddingLeft: note.parent_id ? 36 : undefined }}
              >
                <BookOpen className="h-[18px] w-[18px] shrink-0 text-ink-tertiary" strokeWidth={1.5} aria-hidden />
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink">
                  {note.title || "Sin título"}
                </span>
                <span className="shrink-0 text-[13px] text-ink-secondary">
                  {note.word_count ? `${note.word_count} palabras` : "Vacío"}
                </span>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-ink-tertiary group-hover:text-ink"
                  strokeWidth={1.5}
                  aria-label="Abrir en Kairos"
                />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Unos apuntes largos se entrenan de a una parte por sesión. */
function Parts({ part: { number, total, title } }: { part: NotesPart }) {
  return (
    <div className="rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-soft">
      <p className="text-[15px] font-semibold text-ink">
        Ahora toca la parte {number} de {total}
      </p>
      <p className="mt-0.5 text-[14px] leading-snug text-ink-secondary">
        «{title}». Como son largos, cada sesión trabaja una parte.
      </p>
      <div aria-hidden className="mt-3.5 flex gap-1">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cn(
              "h-2 flex-1 rounded-full",
              i < number - 1 && "bg-spark",
              i === number - 1 && "bg-spark/35",
              i > number - 1 && "bg-black/[0.07]",
            )}
          />
        ))}
      </div>
    </div>
  );
}
