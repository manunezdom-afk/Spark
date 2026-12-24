import { AlignLeft, CircleCheck, ListChecks, type LucideIcon } from "lucide-react";

import type { TestAnswer, TestType } from "@/modules/spark/types";

export interface TestTypeInfo {
  label: string;
  /** Dentro de una frase: «Prueba de alternativas». */
  title: string;
  description: string;
  Icon: LucideIcon;
  /** Cantidades que se ofrecen. */
  counts: number[];
  defaultCount: number;
  /** Tiempo sugerido por pregunta para el reloj. */
  secondsPerQuestion: number;
}

export const TEST_TYPES: Record<TestType, TestTypeInfo> = {
  alternativas: {
    label: "Alternativas",
    title: "Prueba de alternativas",
    description: "Cuatro opciones por pregunta. La nota sale al instante.",
    Icon: ListChecks,
    counts: [5, 10, 15, 20],
    defaultCount: 10,
    secondsPerQuestion: 75,
  },
  verdadero_falso: {
    label: "Verdadero o falso",
    title: "Prueba de verdadero o falso",
    description: "Afirmaciones para decidir rápido. Buena para calentar.",
    Icon: CircleCheck,
    counts: [5, 10, 15, 20],
    defaultCount: 10,
    secondsPerQuestion: 40,
  },
  desarrollo: {
    label: "Desarrollo",
    title: "Prueba de desarrollo",
    description: "Respondes con tus palabras y Nova corrige cada respuesta.",
    Icon: AlignLeft,
    counts: [1, 3, 5, 8],
    defaultCount: 3,
    secondsPerQuestion: 300,
  },
};

export function isAnswered(answer: TestAnswer | undefined): boolean {
  return answer?.selected_index !== undefined || Boolean(answer?.text_answer?.trim());
}
