import {
  getAllMastery,
  getCompletedSessionsLast,
  getErrorPatterns,
  getTopics,
} from "@/lib/spark/queries";
import { rankTopics, type TopicOption } from "@/lib/spark/study-plan";
import { getUserTimeZone } from "@/lib/time/user-zone";

type Client = Awaited<
  ReturnType<typeof import("@/lib/supabase/server").getSupabaseServerClient>
>;

/** Los temas de la persona con su nivel, el que más lo necesita primero. */
export async function getTopicOptions(db: Client, userId: string): Promise<TopicOption[]> {
  const [topics, mastery, errors, completed] = await Promise.all([
    getTopics(db, userId),
    getAllMastery(db, userId),
    getErrorPatterns(db, userId, undefined, 200),
    getCompletedSessionsLast(db, userId, 84),
  ]);
  return rankTopics({ topics, mastery, errors, completed }, new Date(), await getUserTimeZone());
}

/** Los temas que vienen en la dirección (`?topic=a&topic=b`) y existen. */
export function requestedTopics(
  param: string | string[] | undefined,
  options: TopicOption[],
  max: number,
): string[] {
  const asked = [param ?? []].flat().flatMap((value) => value.split(","));
  return options
    .map((o) => o.topic.id)
    .filter((id) => asked.includes(id))
    .slice(0, max);
}
