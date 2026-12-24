import type { SupabaseClient } from "@supabase/supabase-js";

import { rows } from "@/lib/supabase/read";

import { deleteTopics } from "./queries";

/**
 * Temas de ejemplo con material de verdad, para probar los métodos sin tener
 * apuntes a mano. Se pueden unir entre sí en «Conectar temas».
 */
const DEMO_TOPICS = [
  {
    title: "Por qué olvidamos",
    category: "Psicología",
    tags: ["memoria", "aprendizaje"],
    summary: `Hermann Ebbinghaus midió su propia memoria en 1885 y describió la curva del olvido: sin repaso, se pierde la mayor parte de lo aprendido en los primeros días, y la pérdida es más rápida al principio.

Releer da sensación de dominio, pero deja poca huella: reconocer un texto no es lo mismo que recordarlo. Lo que fija un recuerdo es el esfuerzo de recuperarlo sin mirar (práctica de recuperación).

El otro factor es el tiempo. Repasar varias veces separadas por días funciona mejor que la misma cantidad de estudio en una sola tarde (efecto de espaciado). Conviene repasar justo cuando empieza a costar, porque cada recuperación difícil pero exitosa hace más lento el olvido siguiente.

Los errores también enseñan, siempre que se corrijan pronto: los que cometemos con mucha seguridad, una vez corregidos, son de los que mejor se recuerdan.`,
  },
  {
    title: "Por qué procrastinamos",
    category: "Psicología",
    tags: ["hábitos", "motivación"],
    summary: `Procrastinar es postergar algo importante aunque sepas que te va a perjudicar. No es flojera ni mala administración del tiempo: es una forma de evitar una emoción incómoda (aburrimiento, miedo a fallar, confusión) que la tarea despierta.

Evitarla alivia al instante, y ese alivio refuerza el hábito. El costo llega después: más presión, menos calidad y más culpa, lo que vuelve la tarea todavía más desagradable.

El sesgo del presente lo empeora: una recompensa inmediata pesa más que una mayor pero lejana. Por eso una entrega a dos meses casi no motiva y la misma entrega mañana sí.

Ayuda achicar el primer paso hasta que no dé miedo, decidir de antemano cuándo y dónde se hará («si termino de almorzar, abro el informe») y quitar de la vista las distracciones. Tratarse con dureza después de fallar aumenta la probabilidad de volver a postergar.`,
  },
];

async function demoTopicIds(db: SupabaseClient, userId: string): Promise<string[]> {
  const topics = rows<{ id: string }>(
    await db.from("spark_topics").select("id").eq("user_id", userId).eq("is_demo", true),
  );
  return topics.map((t) => t.id);
}

/** Crea los ejemplos que falten y devuelve los ids de todos. */
export async function seedDemoData(
  db: SupabaseClient,
  userId: string,
): Promise<{ topicIds: string[] }> {
  const existing = await demoTopicIds(db, userId);
  if (existing.length >= DEMO_TOPICS.length) return { topicIds: existing };

  const { data, error } = await db
    .from("spark_topics")
    .insert(DEMO_TOPICS.map((t) => ({ ...t, user_id: userId, is_demo: true, source_note_ids: [] })))
    .select("id");
  if (error) throw new Error(error.message);
  return { topicIds: (data ?? []).map((t) => t.id) };
}

/**
 * Quita los ejemplos. Con `keepTrained`, conserva los que la persona ya
 * entrenó: ahí hay progreso suyo.
 */
export async function clearDemoData(
  db: SupabaseClient,
  userId: string,
  { keepTrained }: { keepTrained: boolean },
): Promise<void> {
  // Las versiones anteriores creaban también una sesión de muestra. Borrarla
  // arrastra sus turnos.
  await db.from("spark_learning_sessions").delete().eq("user_id", userId).eq("is_demo", true);

  let ids = await demoTopicIds(db, userId);
  if (ids.length && keepTrained) {
    const sessions = rows<{ topic_ids: string[] }>(
      await db.from("spark_learning_sessions").select("topic_ids").eq("user_id", userId),
    );
    const trained = new Set(sessions.flatMap((s) => s.topic_ids));
    ids = ids.filter((id) => !trained.has(id));
  }
  await deleteTopics(db, userId, ids.map((id) => ({ id, kairos_subject_id: null })));
}
