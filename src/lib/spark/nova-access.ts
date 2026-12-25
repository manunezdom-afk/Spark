import { cookies } from "next/headers";

import type { AiUsage } from "@/lib/spark/limits";
import { NOVA_COOKIE } from "@/lib/spark/nova-status";
import { getAiUsage } from "@/lib/spark/queries";

type Client = Awaited<
  ReturnType<typeof import("@/lib/supabase/server").getSupabaseServerClient>
>;

export interface NovaAccess {
  usage: AiUsage;
  /** Hace un momento no pudo contestar. */
  away: boolean;
  /** No se puede contar con ella ahora: no está o se acabaron las respuestas del día. */
  out: boolean;
}

export async function getNovaAccess(
  db: Client,
  user: Parameters<typeof getAiUsage>[1],
): Promise<NovaAccess> {
  const [usage, jar] = await Promise.all([getAiUsage(db, user), cookies()]);
  const away = jar.get(NOVA_COOKIE)?.value === "off";
  return { usage, away, out: away || usage.left === 0 };
}
