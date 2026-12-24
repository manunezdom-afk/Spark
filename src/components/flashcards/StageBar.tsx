import { CARD_STAGES, type CardStage, type StageCount } from "@/lib/spark/cards";
import { cn } from "@/lib/utils/cn";

/** Los mismos tonos que los escalones de Progreso: más intenso, más firme. */
export const STAGE_LOOK: Record<CardStage, { label: string; bar: string; hint: string }> = {
  nueva: { label: "Nuevas", bar: "bg-black/[0.12]", hint: "Aún sin repasar" },
  aprendiendo: { label: "Aprendiendo", bar: "bg-spark/65", hint: "Vuelven seguido" },
  firme: { label: "Firmes", bar: "bg-gradient-spark", hint: "Aguantan 3 semanas o más" },
};

/** Qué parte de un mazo ya está firme, de un vistazo. */
export function StageBar({ stages, className }: { stages: StageCount; className?: string }) {
  const total = CARD_STAGES.reduce((sum, stage) => sum + stages[stage], 0);
  if (!total) return null;
  return (
    <span
      role="img"
      aria-label={CARD_STAGES.filter((s) => stages[s])
        .map((s) => `${stages[s]} ${STAGE_LOOK[s].label.toLowerCase()}`)
        .join(", ")}
      className={cn("flex h-2 gap-0.5 overflow-hidden rounded-full", className)}
    >
      {[...CARD_STAGES].reverse().map(
        (stage) =>
          stages[stage] > 0 && (
            <span
              key={stage}
              className={cn("h-full min-w-1.5 rounded-full", STAGE_LOOK[stage].bar)}
              style={{ flexGrow: stages[stage], flexBasis: 0 }}
            />
          ),
      )}
    </span>
  );
}
