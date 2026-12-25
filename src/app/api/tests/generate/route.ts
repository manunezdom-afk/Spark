import { NextResponse, type NextRequest } from 'next/server';

import { FAST_MODEL, friendlyAIError, getClaudeClient, readText, UserFacingError } from '@/lib/ai/claude';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import {
  createSession,
  appendTurn,
  getTopicsByIds,
  getNextDeadline,
  getAiUsage,
  spendAiUse,
} from '@/lib/spark/queries';
import { buildKairosContext } from '@/lib/spark/kairos-bridge';
import { limitMessage } from '@/lib/spark/limits';
import { sanitizeQuestions } from '@/lib/spark/test-grading';
import {
  buildAlternativasGenerationPrompt,
  buildDesarrolloGenerationPrompt,
  buildVerdaderoFalsoGenerationPrompt,
} from '@/lib/spark/test-prompts';
import { extractJsonPayload } from '@/lib/streaming/sse';
import { getUserTimeZone } from '@/lib/time/user-zone';

import { MAX_TEST_TOPICS } from '@/modules/spark/engines/catalog';
import type { TestType, TestQuestionsPayload, LearningEngine } from '@/modules/spark/types';

interface GenerateRequest {
  topic_ids: string[];
  test_type: TestType;
  question_count: number;
}

const MAX_QUESTIONS = 20;

const PROMPTS = {
  alternativas: buildAlternativasGenerationPrompt,
  desarrollo: buildDesarrolloGenerationPrompt,
  verdadero_falso: buildVerdaderoFalsoGenerationPrompt,
} satisfies Record<TestType, unknown>;

export async function POST(request: NextRequest) {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Tu sesión expiró. Vuelve a entrar.' }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as Partial<GenerateRequest>;
  const topicIds = [...new Set(body.topic_ids ?? [])].slice(0, MAX_TEST_TOPICS);
  const testType = body.test_type;
  if (!topicIds.length) {
    return NextResponse.json({ error: 'Selecciona al menos un tema.' }, { status: 400 });
  }
  if (!testType || !(testType in PROMPTS)) {
    return NextResponse.json({ error: 'Elige un tipo de prueba.' }, { status: 400 });
  }
  const count = Math.min(Math.max(1, Math.round(Number(body.question_count) || 10)), MAX_QUESTIONS);

  const usage = await getAiUsage(db, user);
  if (!usage.left) return NextResponse.json({ error: limitMessage(usage) }, { status: 429 });

  const topics = await getTopicsByIds(db, topicIds);
  if (!topics.length) {
    return NextResponse.json({ error: 'No encontré esos temas.' }, { status: 404 });
  }

  // Con apuntes de Kairos vinculados, la prueba sale de lo que se vio en clase.
  const material = await buildKairosContext(
    db,
    user.id,
    topics.flatMap((t) => t.source_note_ids ?? []),
  ).catch(() => null);

  try {
    const exam = await getNextDeadline(db, user.id, await getUserTimeZone(), topics);
    const prompt = PROMPTS[testType](topics, count);
    const response = await getClaudeClient().messages.create({
      model: FAST_MODEL,
      max_tokens: 8000,
      system: prompt.system,
      messages: [{ role: 'user', content: [prompt.user, material].filter(Boolean).join('\n\n') }],
    });

    const parsed = extractJsonPayload<{ questions?: unknown }>(readText(response));
    const questions = sanitizeQuestions(parsed?.questions, testType, count);
    if (!questions.length) {
      throw new UserFacingError('No pude armar una prueba con ese material. Intenta de nuevo.');
    }
    await spendAiUse(db, user);

    // Verdadero/falso comparte motor con alternativas: misma corrección,
    // distinta forma de mostrarse. La sesión se crea cuando ya hay preguntas,
    // así un fallo no deja pruebas vacías en el historial.
    const engine: LearningEngine =
      testType === 'desarrollo' ? 'test_desarrollo' : 'test_alternativas';
    const session = await createSession(db, {
      user_id: user.id,
      topic_ids: topics.map((t) => t.id),
      selected_note_ids: [],
      engine,
      status: 'active',
      persona: null,
      scenario: null,
      objective: null,
      intensity: null,
      score: null,
      feedback: null,
      errors_found: [],
      nearest_deadline: null,
      days_to_deadline: exam?.days ?? null,
    });

    const payload: TestQuestionsPayload = {
      type: 'test_questions',
      test_type: testType,
      questions,
    };
    await appendTurn(db, {
      session_id: session.id,
      role: 'assistant',
      content: `Prueba generada: ${questions.length} preguntas`,
      payload,
      turn_index: 0,
    });

    // Las preguntas no se devuelven aquí: viajan con sus respuestas correctas.
    return NextResponse.json({ session_id: session.id }, { status: 201 });
  } catch (err) {
    console.error('[tests/generate]', err);
    return NextResponse.json({ error: friendlyAIError(err) }, { status: 502 });
  }
}
