import { cn } from "@/lib/utils/cn";

import { CARDS_LOOK } from "@/components/training/step-look";

import { METHOD_ENGINES, METHOD_GROUPS } from "@/modules/spark/engines/catalog";

import { MethodQuickCard, QuickCard } from "./MethodQuickCard";

/** Todas las maneras de entrenar, según para qué sirven. */
export function MethodGrid({ preview = false, className }: { preview?: boolean; className?: string }) {
  return (
    <div className={cn("grid gap-7 md:grid-cols-3 md:gap-4", className)}>
      {METHOD_GROUPS.map(({ purpose, engines }) => (
        <section key={purpose} className="flex flex-col">
          <h3 className="mb-3 text-[15px] font-semibold tracking-tight text-ink-secondary">{purpose}</h3>
          <div className="flex flex-1 flex-col gap-3">
            {engines.map((engine) => (
              <MethodQuickCard key={engine} engine={engine} preview={preview} />
            ))}
            {/* No es una sesión, pero es lo que hace que lo aprendido dure. */}
            {purpose === "Para recordar" && (
              <QuickCard
                {...CARDS_LOOK}
                title="Tarjetas"
                text="Lo que te costó vuelve justo antes de que lo olvides."
                detail="Un poco cada día · sin IA"
                order={METHOD_ENGINES.length}
                href={preview ? null : "/flashcards"}
              />
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
