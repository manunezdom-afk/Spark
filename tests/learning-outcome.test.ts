import { describe, expect, it } from "vitest";
import { findSameQuestion, findSimilarError, similarity } from "@/lib/spark/error-matching";
import { masteryChanges, resolveTopicId } from "@/lib/spark/outcome";
import {
  answeredQuestions,
  gradeChoices,
  gradeWritten,
  reviewFromTest,
  sanitizeQuestions,
  toPublicQuestions,
} from "@/lib/spark/test-grading";
import { buildEvaluatorPrompt, parseEvaluation } from "@/modules/spark/prompts/evaluator";
import type { EngineContext, SparkTopic } from "@/modules/spark/types";
import { clipMaterial } from "@/modules/spark/material";
import { mastery, topic, turns } from "./helpers";

describe("parseEvaluation", () => {
  it("redondea y acota la nota, y descarta lo que viene mal formado", () => {
    const result = parseEvaluation({
      score: "72.6",
      feedback: "Bien",
      breakdown: [{ criterion: "Profundidad", value: 140 }, { criterion: "", value: 3 }, null],
      errors: [{ type: "inventado", description: "Confunde causa y efecto" }, { description: "" }],
      cards: [{ front: "¿Qué?", back: "Eso" }, { front: "sin reverso" }],
      overcome: [1, 0, "2", 3.5],
    });
    expect(result?.score).toEqual({
      type: "score",
      score: 73,
      breakdown: [{ criterion: "Profundidad", value: 100 }],
      feedback: "Bien",
    });
    expect(result?.errors).toEqual([
      { type: "conceptual", description: "Confunde causa y efecto", example: null, topic: null },
    ]);
    expect(result?.cards).toHaveLength(1);
    expect(result?.overcome).toEqual([1]);
  });

  it("sin nota o sin comentario no hay evaluación", () => {
    expect(parseEvaluation({ feedback: "Bien" })).toBeNull();
    expect(parseEvaluation({ score: 50 })).toBeNull();
    expect(parseEvaluation(null)).toBeNull();
  });
});

describe("buildEvaluatorPrompt", () => {
  it("incluye lo que Nova preguntó, no solo su texto", () => {
    const ctx = { topics: [{ title: "Fotosíntesis" }], error_patterns: [], mastery: [] } as unknown as EngineContext;
    const { system, user } = buildEvaluatorPrompt(
      "socratic",
      ctx,
      turns(
        ["assistant", "Hola", { type: "socratic_layer", layer: 1, question: "¿De dónde sale el oxígeno?", prior_answer_grade: null, prior_answer_note: null, closing_summary: null, gaps_detected: [] }],
        ["user", "Del agua"],
      ),
    );
    expect(system).toContain("«Fotosíntesis»");
    expect(user).toContain("¿De dónde sale el oxígeno?");
    expect(user).toContain("[Estudiante]\nDel agua");
  });
});

describe("errores repetidos", () => {
  it("reconoce el mismo error con otra redacción", () => {
    const known = [{ description: "Confunde la señal social con el placer propio" }, { description: "Omite el riesgo percibido" }];
    expect(findSimilarError("Confunde señal social y placer propio al explicar", known)).toBe(known[0]);
    expect(findSimilarError("No distingue costo fijo de variable", known)).toBeNull();
    expect(similarity("", "algo")).toBe(0);
  });
  it("no junta cosas distintas que se escriben casi igual", () => {
    const phases = [{ description: "Confunde la fase G1 con otra" }];
    expect(findSimilarError("Confunde la fase G2 con otra", phases)).toBeNull();
    const asked = [{ description: "¿Cuál es la derivada de x² + 5?" }];
    expect(findSameQuestion("¿Cuál es la derivada de x² − 5?", asked)).toBeNull();
    expect(findSameQuestion("¿Cuál es la  derivada de x² + 5? ", asked)).toBe(asked[0]);
  });
  it("ubica el tema por su título y si no, usa el primero", () => {
    const topics = [{ id: "a", title: "Luz" }, { id: "b", title: "Agua" }] as SparkTopic[];
    expect(resolveTopicId(" agua ", topics)).toBe("b");
    expect(resolveTopicId("Otro", topics)).toBe("a");
    expect(resolveTopicId(null, [])).toBeNull();
  });
});

describe("pruebas", () => {
  const raw = [
    { id: 9, text: "¿Qué pesa más?", options: ["A. Precio", "B) Riesgo", "C. Color", "D. Hora"], correct_index: 1, explanation: "El riesgo" },
    { id: 9, text: "Sin respuesta válida", options: ["A. x", "B. y"], correct_index: 7 },
    { text: "" },
  ];
  const first = () => 0;
  const questions = sanitizeQuestions(raw, "alternativas", 5, first);

  it("renumera, mezcla las opciones y conserva cuál es la correcta", () => {
    expect(questions).toHaveLength(1);
    expect(questions[0].id).toBe(1);
    expect(questions[0].options?.[questions[0].correct_index ?? -1]).toMatch(/Riesgo$/);
    expect(questions[0].options?.[0]).toMatch(/^A\. /);
  });

  it("nunca envía al navegador la respuesta ni la explicación", () => {
    expect(toPublicQuestions(questions)).toEqual([
      { id: 1, text: "¿Qué pesa más?", options: questions[0].options },
    ]);
  });

  it("corrige y convierte lo fallado en errores y tarjetas", () => {
    const wrong = questions[0].correct_index === 0 ? 1 : 0;
    const results = gradeChoices(questions, [{ question_id: 1, selected_index: wrong }]);
    expect(results[0]).toMatchObject({ correct: false, score: 0, correct_answer: "Riesgo" });
    const review = reviewFromTest("alternativas", questions, results);
    expect(review.cards).toEqual([{ front: "¿Qué pesa más?", back: "Riesgo. El riesgo", hint: null, topic: null }]);
    expect(review.errors[0].example).toMatch(/^Respondiste: «/);
  });

  it("en desarrollo, una respuesta en blanco vale 0 aunque la IA le ponga nota", () => {
    const questions = [1, 2].map((id) => ({ id, text: `Pregunta ${id}`, expected_concepts: ["causa"] }));
    const answers = [{ question_id: 1, text_answer: "Porque sube el riesgo" }, { question_id: 2, text_answer: "  " }];
    expect(answeredQuestions(questions, answers).map((q) => q.id)).toEqual([1]);
    const grades = [
      { question_id: "1", score: 81.6, feedback: " Bien " },
      { question_id: 2, score: 45, feedback: "Faltó la causa" },
    ];
    expect(gradeWritten(questions, answers, grades)).toEqual([
      { question_id: 1, correct: true, score: 82, feedback: "Bien", user_answer: "Porque sube el riesgo" },
      { question_id: 2, correct: false, score: 0, feedback: "Sin responder." },
    ]);
    const review = reviewFromTest("desarrollo", questions, gradeWritten(questions, answers, grades) ?? [], answers);
    expect(review.cards).toEqual([{ front: "Pregunta 2", back: "Debe incluir: causa.", hint: null, topic: null }]);
    // Sin nota para algo que sí respondió, se corrige de nuevo en vez de regalarle un 0.
    expect(gradeWritten(questions, answers, [])).toBeNull();
  });

  it("verdadero o falso siempre queda con dos opciones fijas", () => {
    expect(sanitizeQuestions([{ text: "El agua hierve a 90°", correct_index: 1 }], "verdadero_falso", 5)[0].options).toEqual([
      "A. Verdadero",
      "B. Falso",
    ]);
  });
});

describe("masteryChanges", () => {
  it("promedia con las sesiones anteriores y marca la primera vez", () => {
    const changes = masteryChanges(
      [topic("a"), topic("b")],
      [mastery("a", { mastery_score: 40, total_sessions: 3 })],
      80,
    );
    expect(changes).toEqual([
      { topic_id: "a", before: 40, after: 50 },
      { topic_id: "b", before: null, after: 80 },
    ]);
  });
});

describe("clipMaterial", () => {
  it("deja pasar apuntes cortos y trata lo vacío como ausente", () => {
    expect(clipMaterial("  Una idea.  ")).toBe("Una idea.");
    expect(clipMaterial("   ")).toBeNull();
    expect(clipMaterial(null)).toBeNull();
  });

  it("corta los largos al final de una oración", () => {
    const clipped = clipMaterial("Primera idea. Segunda idea. Tercera idea larguísima", 30);
    expect(clipped).toBe("Primera idea. Segunda idea.\n[…]");
  });
});
