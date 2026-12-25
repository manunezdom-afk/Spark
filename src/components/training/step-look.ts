import { ClipboardList, Layers, type LucideIcon } from "lucide-react";

import { isTest, type StudyStep } from "@/lib/spark/study-plan";

import { ENGINE_LABELS } from "@/modules/spark/engines/catalog";
import { getEngineTheme } from "@/modules/spark/engines/themes";

export interface StepLook {
  Icon: LucideIcon;
  accent: string;
  /** Tono oscuro del acento, para texto. */
  ink: string;
  label: string;
}

/** «Preguntas guiadas · 8 min». Sin el método si ya es el título. */
export function stepMeta(step: StudyStep, label: string): string {
  return [label !== step.title && label, step.minutes !== null && `${step.minutes} min`]
    .filter(Boolean)
    .join(" · ");
}

/** Las tarjetas no son un método con sesión, pero se ven como uno. */
export const CARDS_LOOK: StepLook = {
  Icon: Layers,
  accent: "#FF8A4C",
  ink: "#B4521D",
  label: "Repaso de tarjetas",
};

/** Ícono, color y nombre de un paso según su método. */
export function stepLook(step: Pick<StudyStep, "engine">): StepLook {
  if (!step.engine) return CARDS_LOOK;
  const { Icon, accent, ink } = getEngineTheme(step.engine);
  return isTest(step.engine)
    ? { Icon: ClipboardList, accent, ink, label: "Prueba" }
    : { Icon, accent, ink, label: ENGINE_LABELS[step.engine] };
}
