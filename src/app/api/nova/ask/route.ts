import { NextResponse } from "next/server";

import { FAST_MODEL, friendlyAIError, getClaudeClient, readText } from "@/lib/ai/claude";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  getUserContext,
  getTopics,
  getTopic,
  getAllMastery,
  getDueFlashcardsCount,
  getDueMasteryCount,
  getDaysToNearestDeadline,
  getErrorPatterns,
  getSessions,
  checkRateLimit,
  incrementRateLimit,
} from "@/lib/spark/queries";
import { buildKairosContext } from "@/lib/spark/kairos-bridge";
import { NOVA_HELP_SYSTEM } from "@/lib/nova/system-prompts";
import { getUserTimeZone } from "@/lib/time/user-zone";

import { clipMaterial } from "@/modules/spark/material";

interface AskBody {
  question?: string;
  surface?: "dashboard" | "topic" | "session" | "mastery" | "review" | "test";
  scopeLabel?: string;
  topicId?: string;
}

export async function POST(req: Request) {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Inicia sesión para hablar con Nova." }, { status: 401 });
  }

  let body: AskBody;
  try {
    body = (await req.json()) as AskBody;
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido." }, { status: 400 });
  }

  const question = body.question?.trim();
  if (!question) {
    return NextResponse.json({ error: "La pregunta es requerida." }, { status: 400 });
  }

  const rate = await checkRateLimit(db, user.id);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Llegaste al límite diario de IA. Vuelve mañana." },
      { status: 429 },
    );
  }

  let contextBlock = "";
  let kairosBlock: string | null = null;

  try {
    const [
      userCtx,
      topics,
      mastery,
      dueFlashcards,
      dueMastery,
      daysToDeadline,
      sessions,
    ] = await Promise.all([
      getUserContext(db, user.id),
      getTopics(db, user.id),
      getAllMastery(db, user.id),
      getDueFlashcardsCount(db, user.id),
      getDueMasteryCount(db, user.id),
      getDaysToNearestDeadline(db, user.id, await getUserTimeZone()),
      getSessions(db, user.id, "active"),
    ]);

    const masteryByTopic = new Map(mastery.map((m) => [m.topic_id, m]));
    const realTopics = topics.filter((t) => !t.is_demo);

    const lines: string[] = ["## Contexto actual del usuario"];

    if (userCtx?.career || userCtx?.user_role) {
      lines.push(
        `- Carrera/Rol: ${userCtx.career ?? "—"}${userCtx.user_role ? ` · ${userCtx.user_role}` : ""}`,
      );
    }
    if (userCtx?.learning_style) {
      lines.push(`- Estilo de aprendizaje: ${userCtx.learning_style}`);
    }
    if (userCtx?.active_projects?.length) {
      const top = userCtx.active_projects.slice(0, 3);
      lines.push(
        `- Proyectos activos: ${top.map((p) => `${p.name}${p.deadline ? ` (deadline ${p.deadline})` : ""}`).join("; ")}`,
      );
    }
    if (daysToDeadline !== null) {
      lines.push(`- Próximo evento crítico (Focus): en ${daysToDeadline} día(s).`);
    }

    lines.push(`- Tarjetas pendientes hoy: ${dueFlashcards}`);
    lines.push(`- Temas que toca repasar: ${dueMastery}`);
    lines.push(`- Sesiones abiertas sin terminar: ${sessions.length}`);

    if (realTopics.length === 0) {
      lines.push(
        "- El usuario aún no tiene temas propios. Recomiéndale escribir uno, o pegar sus apuntes, en Hoy.",
      );
    } else {
      lines.push(
        `- Temas guardados (${realTopics.length}): ${realTopics
          .slice(0, 8)
          .map((t) => {
            const m = masteryByTopic.get(t.id);
            const score = m ? `${m.mastery_score}%` : "sin sesiones";
            return `${t.title} [${score}]`;
          })
          .join("; ")}`,
      );
    }

    // Topic-scoped context
    if (body.topicId) {
      const topic = await getTopic(db, body.topicId);
      if (topic && topic.user_id === user.id) {
        lines.push("", "## Tema activo en pantalla");
        lines.push(`- Título: ${topic.title}`);
        const material = clipMaterial(topic.summary);
        if (material) lines.push(`- Apuntes: ${material}`);
        if (topic.tags.length) lines.push(`- Etiquetas: ${topic.tags.join(", ")}`);
        const m = masteryByTopic.get(topic.id);
        if (m) {
          lines.push(
            `- Dominio actual: ${m.mastery_score}% (sesiones: ${m.total_sessions}, errores: ${m.total_errors})`,
          );
        } else {
          lines.push("- Sin sesiones todavía.");
        }
        const errors = await getErrorPatterns(db, user.id, [topic.id]);
        if (errors.length > 0) {
          lines.push(
            `- Errores recurrentes (${errors.length}): ${errors
              .slice(0, 3)
              .map((e) => `[${e.error_type}] ${e.description.slice(0, 80)}`)
              .join("; ")}`,
          );
        }

        // Inject Kairos context if topic is linked
        if (topic.source_note_ids?.length) {
          kairosBlock = await buildKairosContext(
            db,
            user.id,
            topic.source_note_ids,
          );
        }
      }
    }

    contextBlock = lines.join("\n");
  } catch (err) {
    console.error("[nova/ask] error gathering context", err);
    contextBlock = "## Contexto actual del usuario\n- (no disponible en este momento)";
  }

  const surfaceHint = body.scopeLabel
    ? `El usuario está mirando: ${body.scopeLabel}.`
    : "";

  const userMessage = [
    contextBlock,
    kairosBlock ? `\n${kairosBlock}` : "",
    "",
    surfaceHint,
    "",
    `Pregunta del usuario:\n${question}`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const message = await getClaudeClient().messages.create({
      model: FAST_MODEL,
      max_tokens: 700,
      // El texto de ayuda es largo y siempre igual: en caché cuesta menos y
      // responde antes.
      system: [
        {
          type: "text",
          text: NOVA_HELP_SYSTEM,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [{ role: "user", content: userMessage }],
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
