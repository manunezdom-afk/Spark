import { NextResponse, type NextRequest } from 'next/server';

import { FAST_MODEL, friendlyAIError, getClaudeClient, readText, UserFacingError } from '@/lib/ai/claude';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import {
  getSession,
  getSessionTurns,
  getMasteryStates,
  getTopicsByIds,
  appendTurn,
  incrementRateLimit,
} from '@/lib/spark/queries';
import { saveLearningOutcome } from '@/lib/spark/outcome';
import { gradeChoices, reviewFromTest } from '@/lib/spark/test-grading';
import { buildDesarrolloEvaluationPrompt } from '@/lib/spark/test-prompts';
import { extractJsonPayload } from '@/lib/streaming/sse';

import type {
  TestAnswer,
  TestQuestion,
  TestQuestionResult,
  TestQuestionsPayload,
  TestResultPayload,
} from '@/modules/spark/types';

interface SubmitRequest {
  session_id: string;
  answers: TestAnswer[];
}

const average = (values: number[]) =>
  values.length ? Math.round(values.reduce((sum, v) => sum + v, 0) / values.length) : 0;

/** Corrige las preguntas abiertas con IA. Una sin responder vale 0. */
async function gradeWritten(
  questions: TestQuestion[],
  answers: TestAnswer[],
): Promise<{ results: TestQuestionResult[]; feedback: string }> {
  const { system, user } = buildDesarrolloEvaluationPrompt(questions, answers);
  const response = await getClaudeClient().messages.create({
    model: FAST_MODEL,
    max_tokens: 4000,
    system,
    messages: [{ role: 'user', content: user }],
  });
  const parsed = extractJsonPayload<{
    results?: { question_id: number; score: number; feedback: string }[];
    overall_feedback?: string;
  }>(readText(response));
  if (!parsed?.results?.length) {
    throw new UserFacingError('No pude corregir tu prueba. Intenta enviarla de nuevo.');
  }

  const results = questions.map((q): TestQuestionResult => {
    const graded = parsed.results?.find((r) => Number(r.question_id) === q.id);
    const score = Math.max(0, Math.min(100, Math.round(Number(graded?.score) || 0)));
    return {
      question_id: q.id,
      correct: score >= 60,
      score,
      feedback: graded?.feedback?.trim() || 'Sin comentario para esta respuesta.',
    };
  });
  return { results, feedback: parsed.overall_feedback?.trim() ?? '' };
}

export async function POST(request: NextRequest) {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Tu sesión expiró. Vuelve a entrar.' }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as Partial<SubmitRequest>;
  const session = body.session_id ? await getSession(db, body.session_id) : null;
  if (!session || session.user_id !== user.id) {
    return NextResponse.json({ error: 'Prueba no encontrada.' }, { status: 404 });
  }
  if (session.status !== 'active') {
    return NextResponse.json({ error: 'Esta prueba ya fue enviada.' }, { status: 409 });
  }

  const [turns, topics, mastery] = await Promise.all([
    getSessionTurns(db, session.id),
    getTopicsByIds(db, session.topic_ids),
    getMasteryStates(db, user.id, session.topic_ids),
  ]);
  const questionsTurn = turns.find((t) => t.payload?.type === 'test_questions');
  if (!questionsTurn?.payload) {
    return NextResponse.json({ error: 'No encontré las preguntas de esta prueba.' }, { status: 404 });
  }

  const { questions, test_type: testType } = questionsTurn.payload as TestQuestionsPayload;
  const answers = Array.isArray(body.answers) ? body.answers : [];

  let results: TestQuestionResult[];
  let feedback: string;
  if (testType === 'desarrollo') {
    try {
      ({ results, feedback } = await gradeWritten(questions, answers));
      await incrementRateLimit(db, user.id);
    } catch (err) {
      console.error('[tests/submit] falló la corrección', { sessionId: session.id, err });
      return NextResponse.json({ error: friendlyAIError(err) }, { status: 502 });
    }
  } else {
    results = gradeChoices(questions, answers);
    feedback = '';
  }

  const score = average(results.map((r) => r.score));
  const correctCount = results.filter((r) => r.correct).length;
  if (!feedback) {
    feedback = `Acertaste ${correctCount} de ${questions.length}.${
      correctCount < questions.length ? ' Lo que fallaste quedó en tus tarjetas de repaso.' : ''
    }`;
  }

  const payload: TestResultPayload = {
    type: 'test_result',
    score,
    question_results: results,
    feedback,
  };

  try {
    await appendTurn(db, {
      session_id: session.id,
      role: 'user',
      content: 'Respuestas enviadas',
      payload: null,
      turn_index: turns.length,
    });
    await appendTurn(db, {
      session_id: session.id,
      role: 'assistant',
      content: `Resultado: ${score}/100`,
      payload,
      turn_index: turns.length + 1,
    });
    await saveLearningOutcome(db, user.id, {
      session,
      topics,
      mastery,
      score,
      feedback,
      ...reviewFromTest(testType, questions, results, answers),
    });
  } catch (err) {
    console.error('[tests/submit] no se pudo guardar el resultado', { sessionId: session.id, err });
    return NextResponse.json(
      { error: 'No pude guardar tu resultado. Intenta enviarla de nuevo.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ session_id: session.id, score, correct_count: correctCount });
}
