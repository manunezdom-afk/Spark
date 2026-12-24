import type { CSSProperties } from "react";
import Link from "next/link";

import type { TopicOption } from "@/lib/spark/study-plan";
import { STAGES, topicNeed, topicStage, type StageName } from "@/lib/spark/topic-status";
import { cn } from "@/lib/utils/cn";

/** De más claro a más intenso: se ve subir un tema de escalón en escalón. */
const LOOK: Record<StageName, { bar: string; hint: string }> = {
  "Sin entrenar": { bar: "bg-black/[0.10]", hint: "Listos para empezar" },
  Empezando: { bar: "bg-spark/35", hint: "Hasta 44" },
  "En camino": { bar: "bg-spark/65", hint: "De 45 a 69" },
  Firme: { bar: "bg-spark", hint: "De 70 a 84" },
  Dominado: { bar: "bg-gradient-spark", hint: "Desde 85" },
};

/** Los temas en su escalón de dominio. */
export function MasteryLadder({ options }: { options: TopicOption[] }) {
  return (
    <ol className="grid gap-x-3 gap-y-6 lg:grid-cols-5 lg:items-end">
      {STAGES.map(({ name }, step) => {
        const topics = options.filter((o) => topicStage(o.level) === name);
        return (
          <li key={name} className={cn("flex flex-col", !topics.length && "hidden lg:flex")}>
            <ul className="flex flex-col gap-2">
              {topics.map((option) => (
                <li key={option.topic.id}>
                  <Link
                    href={`/topics/${option.topic.id}`}
                    className="block rounded-2xl border border-black/[0.06] bg-white p-3.5 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift"
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink">
                        {option.topic.title}
                      </span>
                      {option.level.sessions > 0 && (
                        <span className="text-[15px] font-semibold text-spark-deep">{option.level.score}</span>
                      )}
                    </span>
                    {option.level.sessions > 0 && topicNeed(option) && (
                      <span className="mt-1 block text-[13px] text-ink-secondary">{topicNeed(option)}</span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
            {/* En el teléfono el nombre del escalón va arriba, como título. */}
            <div className="order-first mb-2.5 flex items-center gap-2.5 lg:order-none lg:mb-0 lg:mt-3 lg:block">
              <span
                aria-hidden
                className={cn(
                  "h-3 w-10 rounded-full lg:block lg:h-[var(--alto)] lg:w-full lg:rounded-2xl",
                  LOOK[name].bar,
                )}
                style={{ "--alto": `${20 + step * 26}px` } as CSSProperties}
              />
              <p className="lg:mt-2">
                <span className="text-[15px] font-semibold text-ink">{name}</span>
                <span className="ml-2 text-[13px] text-ink-secondary lg:ml-0 lg:block">{LOOK[name].hint}</span>
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
