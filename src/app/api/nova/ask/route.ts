import { NextResponse } from "next/server";

import { FAST_MODEL, friendlyAIError, getClaudeClient, readText } from "@/lib/ai/claude";
import { NOVA_HELP_SYSTEM } from "@/lib/nova/system-prompts";
import { buildKairosContext } from "@/lib/spark/kairos-bridge";
import {
  checkRateLimit,
  getAllMastery,
  getDueFlashcardsCount,
  getErrorPatterns,
  getNextDeadline,
  getSessions,
  getTopics,
  getUserContext,
  incrementRateLimit,
} from "@/lib/spark/queries";
import { rankTopics } from "@/lib/spark/study-plan";
import { topicNeed } from "@/lib/spark/topic-status";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { formatDaysAhead } from "@/lib/time/relative";
import { getUserTimeZone } from "@/lib/time/user-zone";

import { clipMaterial } from "@/modules/spark/material";

interface Exchange {
  question: string;
  answer: string;
}

interface AskBody {
  question?: string;
  /** Lo que se está mirando: «Tus temas». */
  label?: string;
  topicId?: string;
  /** Lo que ya se habló en este panel. */
  history?: Exchange[];
}

const MAX_QUESTION = 2000;
const MAX_HISTORY = 4;

export async function POST(req: Request) {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as AskBody | null;
  const question = body?.question?.trim().slice(0, MAX_QUESTION);
  if (!body || !question) {
    return NextResponse.json({ error: "Escribe una pregunta." }, { status: 400 });
  }

  const rate = await checkRateLimit(db, user.id);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Llegaste al límite diario de IA. Mañana puedes seguir." },
      { status: 429 },
    );
  }

  const context = await describeSituation(db, user.id, body.topicId).catch((err: unknown) => {
    console.error("[nova/ask] no se pudo reunir el contexto", err);
    return "(Sus datos no están disponibles en este momento.)";
  });
  const history = (Array.isArray(body.history) ? body.history : [])
    .filter((h) => typeof h?.question === "string" && typeof h?.answer === "string" && h.question && h.answer)
    .slice(-MAX_HISTORY)
    .flatMap((h) => [
      { role: "user" as const, content: h.question.slice(0, MAX_QUESTION) },
      { role: "assistant" as const, content: h.answer.slice(0, MAX_QUESTION) },
    ]);

  try {
    const message = await getClaudeClient().messages.create({
      model: FAST_MODEL,
      max_tokens: 700,
      system: `${NOVA_HELP_SYSTEM}\n\n# ESTA PERSONA\n${context}${body.label ? `\n- Está mirando: ${body.label.slice(0, 80)}` : ""}`,
      messages: [...history, { role: "user", content: question }],
    });
    await incrementRateLimit(db, user.id);

    const answer = readText(message);
    if (!answer) throw new Error("respuesta vacía");
    return NextResponse.json({ answer });
  } catch (err) {
    console.error("[nova/ask]", err);
    return NextResponse.json({ error: friendlyAIError(err) }, { status: 502 });
  }
}

type Client = Awaited<ReturnType<typeof getSupabaseServerClient>>;

/** Lo que Nova necesita saber de la persona para aconsejarla. */
async function describeSituation(db: Client, userId: string, topicId?: string): Promise<string> {
  const now = new Date();
  const [profile, topics, mastery, errors, cardsDue, deadline, active] = await Promise.all([
    getUserContext(db, userId),
    getTopics(db, userId),
    getAllMastery(db, userId),
    getErrorPatterns(db, userId, undefined, 100),
    getDueFlashcardsCount(db, userId),
    getNextDeadline(db, userId, await getUserTimeZone()),
    getSessions(db, userId, "active"),
  ]);
  const own = rankTopics(
    { topics: topics.filter((t) => !t.is_demo), mastery, errors, completed: [] },
    now,
  );

  const career = [profile?.career, profile?.user_role].filter(Boolean).join(", ");
  const lines = [
    career && `- Estudia o trabaja en: ${career}`,
    profile?.custom_context && `- Notas suyas: ${profile.custom_context.slice(0, 600)}`,
    deadline && `- Próxima prueba o entrega: ${deadline.name ?? "sin nombre"}, ${formatDaysAhead(deadline.days)}`,
    `- Tarjetas que tocan hoy: ${cardsDue}`,
    active.length > 0 && `- Sesiones a medias: ${active.length}`,
    own.length === 0
      ? "- Todavía no tiene temas propios: puede escribir uno o pegar sus apuntes en Hoy."
      : `- Sus temas, el que más lo necesita primero:\n${own
          .slice(0, 10)
          .map((o) => {
            const level = o.level.sessions ? `dominio ${o.level.score} de 100` : "sin entrenar";
            return `  - ${o.topic.title}: ${[level, topicNeed(o)?.toLowerCase()].filter((x, i, all) => x && all.indexOf(x) === i).join(", ")}`;
          })
          .join("\n")}`,
  ];

  const topic = topicId ? topics.find((t) => t.id === topicId) : undefined;
  if (topic) {
    lines.push(`\n# TEMA QUE TIENE ABIERTO: ${topic.title}`);
    const material = clipMaterial(topic.summary);
    if (material) lines.push(`Sus apuntes:\n${material}`);
    const pending = errors.filter((e) => e.topic_id === topic.id);
    if (pending.length) {
      lines.push(`Errores por corregir:\n${pending.slice(0, 5).map((e) => `- ${e.description}`).join("\n")}`);
    }
    if (topic.source_note_ids.length) {
      lines.push((await buildKairosContext(db, userId, topic.source_note_ids)) ?? "");
    }
  }
  return lines.filter(Boolean).join("\n");
}
