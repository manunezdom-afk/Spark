import { getTopicsByIds, getTrainedTopicIds } from "@/lib/spark/queries";

import { currentPart, MATERIAL_LIMIT } from "@/modules/spark/material";
import type { SparkLearningSession, SparkTopic } from "@/modules/spark/types";

type Client = Awaited<
  ReturnType<typeof import("@/lib/supabase/server").getSupabaseServerClient>
>;

/**
 * Los temas como entran en una sesión. Si los apuntes de uno no caben, `summary`
 * trae solo la parte que sigue a las que ya trabajó: no cambia mientras la
 * sesión está abierta.
 */
export async function getSessionTopics(
  db: Client,
  session: SparkLearningSession,
): Promise<SparkTopic[]> {
  const topics = await getTopicsByIds(db, session.topic_ids);
  const long = topics.filter((t) => (t.summary?.length ?? 0) > MATERIAL_LIMIT).map((t) => t.id);
  if (!long.length) return topics;

  const trained = await getTrainedTopicIds(db, session.user_id, long, session.started_at);
  return topics.map((topic) => {
    const part = currentPart(topic.summary, trained.filter((id) => id === topic.id).length);
    if (!part) return topic;
    const { text, ...info } = part;
    return { ...topic, summary: text, part: info };
  });
}
