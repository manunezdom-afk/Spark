// Contra qué se compara lo que alguien recuerda: las ideas de sus apuntes.

import { getKairosText } from "@/lib/spark/kairos-bridge";
import { splitIdeas } from "@/lib/spark/recall";
import type { SparkLearningSession, SparkTopic } from "@/modules/spark/types";

type Client = Awaited<
  ReturnType<typeof import("@/lib/supabase/server").getSupabaseServerClient>
>;

/** De los apuntes elegidos para la sesión o, sin elegir, de todos los del tema. */
export async function getTopicIdeas(
  db: Client,
  session: SparkLearningSession,
  topic: SparkTopic,
): Promise<string[]> {
  const chosen = session.selected_note_ids ?? [];
  const kairos = await getKairosText(
    db,
    session.user_id,
    chosen.length ? chosen : (topic.source_note_ids ?? []),
  );
  return splitIdeas([topic.summary, kairos].filter(Boolean).join("\n"));
}
