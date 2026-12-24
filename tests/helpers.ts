import type { SparkSessionTurn, TurnPayload } from "@/modules/spark/types";

/** Arma los turnos de una sesión: ["assistant", texto, payload] o ["user", texto]. */
export function turns(
  ...items: ["assistant" | "user", string, TurnPayload?][]
): SparkSessionTurn[] {
  return items.map(([role, content, payload], i) => ({
    id: `turn_${i}`,
    session_id: "session",
    role,
    content,
    payload: payload ?? null,
    turn_index: i,
    created_at: "2026-12-24T12:00:00.000Z",
  }));
}
