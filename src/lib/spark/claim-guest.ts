import { clearDemoData } from "@/lib/spark/seed-demo";
import { row } from "@/lib/supabase/read";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

/** Tablas de Spark con dueño. Los turnos de cada sesión la siguen solos. */
const OWNED_TABLES = [
  "spark_topics",
  "spark_learning_sessions",
  "spark_mastery_states",
  "spark_error_patterns",
  "spark_flashcards",
  "spark_graph_nodes",
  "spark_graph_edges",
];

/**
 * Pasa a una cuenta lo que la persona hizo como invitada. Exige el pase del
 * invitado: solo quien usó esa sesión lo tiene. Devuelve si había algo.
 *
 * Se puede repetir sin riesgo: lo que ya se movió no vuelve a encontrarse.
 */
export async function claimGuestProgress(guestToken: string, userId: string): Promise<boolean> {
  const admin = getSupabaseServiceClient();
  const {
    data: { user: guest },
  } = await admin.auth.getUser(guestToken);
  if (!guest?.is_anonymous || guest.id === userId) return false;

  // Los ejemplos sin usar no viajan: la cuenta puede tener los suyos.
  await clearDemoData(admin, guest.id, { keepTrained: true });

  let moved = false;
  for (const table of OWNED_TABLES) {
    const { data, error } = await admin
      .from(table)
      .update({ user_id: userId })
      .eq("user_id", guest.id)
      .select("id");
    if (error) throw new Error(`${table}: ${error.message}`);
    if (data?.length) moved = true;
  }

  // El perfil es uno por persona: si la cuenta ya tiene el suyo, manda ese.
  const own = row(
    await admin.from("spark_user_context").select("id").eq("user_id", userId).maybeSingle(),
  );
  if (!own) {
    const { error } = await admin
      .from("spark_user_context")
      .update({ user_id: userId })
      .eq("user_id", guest.id);
    if (error) throw new Error(`spark_user_context: ${error.message}`);
  }
  return moved;
}
