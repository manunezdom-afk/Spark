import type { SparkUserContext } from "@/modules/spark/types";

/** Perfil vacío para quien todavía no completó sus datos. */
export function emptyUserContext(userId: string): SparkUserContext {
  const now = new Date().toISOString();
  return {
    id: "",
    user_id: userId,
    career: null,
    user_role: null,
    active_projects: [],
    personal_goals: [],
    learning_style: null,
    custom_context: null,
    created_at: now,
    updated_at: now,
  };
}
