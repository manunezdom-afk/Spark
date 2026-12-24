"use client";

import { usePathname } from "next/navigation";

export interface NovaPageContext {
  /** Tema abierto en pantalla. */
  topicId?: string;
  /** Lo que se está mirando, para decírselo a Nova: «Tus temas». */
  label: string;
}

const LABELS: Record<string, string> = {
  dashboard: "Tu día",
  topics: "Tus temas",
  mastery: "Tu progreso",
  errors: "Tus errores",
  sessions: "Tus sesiones",
  flashcards: "Tu repaso",
  tests: "Pruebas",
  cuenta: "Tu cuenta",
};

export function useNovaContext(): NovaPageContext {
  const [root = "dashboard", id] = usePathname().split("/").filter(Boolean);
  if (root === "topics" && id) return { topicId: id, label: "Este tema" };
  return { label: LABELS[root] ?? "Spark" };
}
