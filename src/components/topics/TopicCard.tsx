import Link from "next/link";
import { Layers } from "lucide-react";

import type { TopicOption } from "@/lib/spark/study-plan";
import { nextReviewLabel, topicNeed } from "@/lib/spark/topic-status";
import { cn } from "@/lib/utils/cn";

import { MasteryRing } from "@/components/mastery/MasteryRing";

/** Un tema de un vistazo: cuánto lo dominas y qué necesita. */
export function TopicCard({
  option,
  cardsDue,
  now,
  timeZone,
}: {
  option: TopicOption;
  cardsDue: number;
  now: Date;
  timeZone?: string;
}) {
  const { topic, level, nextReview } = option;
  const need = topicNeed(option);
  const urgent = need !== null && level.sessions > 0;
  return (
    <Link
      href={`/topics/${topic.id}`}
      className="flex h-full items-center gap-4 rounded-3xl border border-black/[0.06] bg-white/80 p-4 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-black/[0.10] hover:bg-white hover:shadow-lift md:p-5"
    >
      <MasteryRing score={level.sessions ? level.score : null} size={60} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[13px] text-ink-secondary">
          {topic.kairos_subject_id && (
            <span
              aria-hidden
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ background: topic.kairos_color ?? "#A78BFA" }}
            />
          )}
          <span className="truncate">
            {topic.is_demo ? "Ejemplo" : (topic.category ?? (topic.kairos_subject_id && "Kairos"))}
          </span>
        </span>
        <span className="line-clamp-2 text-[16px] font-semibold leading-snug tracking-tight text-ink">
          {topic.title}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px]">
          <span className={cn(urgent ? "font-semibold text-spark-deep" : "text-ink-secondary")}>
            {need ?? (nextReview && nextReviewLabel(nextReview, now, timeZone))}
          </span>
          {cardsDue > 0 && (
            <span className="inline-flex items-center gap-1 text-ink-secondary">
              <Layers className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
              {cardsDue} {cardsDue === 1 ? "tarjeta" : "tarjetas"} hoy
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}
