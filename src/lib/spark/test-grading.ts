// Lógica pura de las pruebas: limpiar las preguntas que generó la IA,
// corregir las de opciones y convertir los fallos en repaso.

import type {
  DetectedCard,
  DetectedError,
  TestAnswer,
  TestQuestion,
  TestQuestionResult,
  TestType,
} from "@/modules/spark/types";

const stripLetter = (option: string) => option.replace(/^\s*[A-Da-d][.)]\s*/, "").trim();
const withLetter = (option: string, i: number) => `${String.fromCharCode(65 + i)}. ${option}`;

function shuffled<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Deja solo preguntas que se pueden responder y corregir, numeradas desde 1.
 * En alternativas también mezcla las opciones: la IA tiende a poner la
 * correcta casi siempre en el mismo lugar.
 */
export function sanitizeQuestions(
  raw: unknown,
  testType: TestType,
  count: number,
  random: () => number = Math.random,
): TestQuestion[] {
  if (!Array.isArray(raw)) return [];
  const questions: TestQuestion[] = [];

  for (const item of raw as Partial<TestQuestion>[]) {
    const text = typeof item?.text === "string" ? item.text.trim() : "";
    if (!text) continue;
    const id = questions.length + 1;
    const explanation = typeof item.explanation === "string" ? item.explanation.trim() : undefined;

    if (testType === "desarrollo") {
      const concepts = Array.isArray(item.expected_concepts)
        ? item.expected_concepts.filter((c) => typeof c === "string" && c.trim())
        : [];
      questions.push({ id, text, expected_concepts: concepts });
      continue;
    }

    const correct = item.correct_index;
    if (testType === "verdadero_falso") {
      if (correct !== 0 && correct !== 1) continue;
      questions.push({ id, text, options: ["A. Verdadero", "B. Falso"], correct_index: correct, explanation });
      continue;
    }

    const options = Array.isArray(item.options)
      ? item.options.filter((o): o is string => typeof o === "string").map(stripLetter)
      : [];
    if (options.length < 2 || typeof correct !== "number" || !options[correct]) continue;
    if (new Set(options).size !== options.length) continue;
    const mixed = shuffled(options, random);
    questions.push({
      id,
      text,
      options: mixed.map(withLetter),
      correct_index: mixed.indexOf(options[correct]),
      explanation,
    });
  }

  return questions.slice(0, count);
}

/** Preguntas sin las respuestas: lo único que viaja al navegador. */
export function toPublicQuestions(questions: TestQuestion[]): TestQuestion[] {
  return questions.map(({ id, text, options }) => ({ id, text, ...(options ? { options } : {}) }));
}

/** Corrige alternativas y verdadero/falso. */
export function gradeChoices(
  questions: TestQuestion[],
  answers: TestAnswer[],
): TestQuestionResult[] {
  return questions.map((q) => {
    const chosen = answers.find((a) => a.question_id === q.id)?.selected_index;
    const correct = chosen !== undefined && chosen === q.correct_index;
    const correctText = stripLetter(q.options?.[q.correct_index ?? -1] ?? "");
    const chosenText = chosen !== undefined ? stripLetter(q.options?.[chosen] ?? "") : "";
    return {
      question_id: q.id,
      correct,
      score: correct ? 100 : 0,
      feedback: correct ? "Correcto." : chosenText ? "Incorrecto." : "Sin responder.",
      correct_answer: correctText,
      ...(chosenText ? { user_answer: chosenText } : {}),
    };
  });
}

const writtenAnswer = (answers: TestAnswer[], questionId: number): string =>
  answers.find((a) => a.question_id === questionId)?.text_answer?.trim() ?? "";

/** Las preguntas abiertas con algo escrito: las únicas que lee la IA. */
export function answeredQuestions(questions: TestQuestion[], answers: TestAnswer[]): TestQuestion[] {
  return questions.filter((q) => writtenAnswer(answers, q.id));
}

/**
 * Une las notas de la IA con lo que se escribió. Una pregunta en blanco vale 0
 * sin consultarla. Null si la IA dejó sin nota alguna respuesta.
 */
export function gradeWritten(
  questions: TestQuestion[],
  answers: TestAnswer[],
  grades: { question_id?: unknown; score?: unknown; feedback?: unknown }[],
): TestQuestionResult[] | null {
  const results: TestQuestionResult[] = [];
  for (const { id } of questions) {
    const answer = writtenAnswer(answers, id);
    if (!answer) {
      results.push({ question_id: id, correct: false, score: 0, feedback: "Sin responder." });
      continue;
    }
    const grade = grades.find((g) => Number(g.question_id) === id);
    const score = Math.round(Number(grade?.score ?? NaN));
    if (Number.isNaN(score)) return null;
    results.push({
      question_id: id,
      correct: score >= 60,
      score: Math.max(0, Math.min(100, score)),
      feedback: typeof grade?.feedback === "string" ? grade.feedback.trim() : "",
      user_answer: answer,
    });
  }
  return results;
}

const MAX_FROM_TEST = 5;

/**
 * Convierte lo que se falló en huecos registrados y en tarjetas, para que
 * una prueba no termine en la nota.
 */
export function reviewFromTest(
  testType: TestType,
  questions: TestQuestion[],
  results: TestQuestionResult[],
  answers: TestAnswer[] = [],
): { errors: DetectedError[]; cards: DetectedCard[] } {
  const failed = results
    .filter((r) => !r.correct)
    .slice(0, MAX_FROM_TEST)
    .flatMap((result) => {
      const question = questions.find((q) => q.id === result.question_id);
      return question ? [{ question, result }] : [];
    });

  const errors = failed.map(({ question, result }): DetectedError => {
    const written = answers.find((a) => a.question_id === question.id)?.text_answer?.trim();
    const said = testType === "desarrollo" ? written?.slice(0, 300) : result.user_answer;
    return {
      type: said ? "conceptual" : "omission",
      description: question.text,
      example: said ? `Respondiste: «${said}»` : "La dejaste sin responder",
      topic: null,
    };
  });

  const cards = failed.map(({ question, result }): DetectedCard => {
    if (testType === "desarrollo") {
      const concepts = question.expected_concepts ?? [];
      return {
        front: question.text,
        back: [
          concepts.length ? `Debe incluir: ${concepts.join(", ")}.` : "",
          result.user_answer ? result.feedback : "",
        ]
          .filter(Boolean)
          .join(" "),
        hint: null,
        topic: null,
      };
    }
    return {
      front: testType === "verdadero_falso" ? `¿Verdadero o falso? ${question.text}` : question.text,
      back: [`${result.correct_answer}.`, question.explanation].filter(Boolean).join(" "),
      hint: null,
      topic: null,
    };
  });

  return { errors, cards: cards.filter((card) => card.back) };
}
