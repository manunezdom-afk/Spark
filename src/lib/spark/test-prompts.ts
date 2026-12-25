// Prompts para el simulador de pruebas de Spark.
// Usados por /api/tests/generate y /api/tests/submit.

import { integer, list, object, string, type Schema } from '@/lib/ai/schema';
import { fitMaterial, MATERIAL_LIMIT, spreadMaterial } from '@/modules/spark/material';
import type { SparkTopic, TestQuestion, TestAnswer, TestType } from '@/modules/spark/types';

function topicsText(topics: SparkTopic[]): string {
  // De unos apuntes largos, pasajes de todas sus partes: la prueba es del tema entero.
  const materials = fitMaterial(topics.map((t) => t.summary ?? ''), MATERIAL_LIMIT, spreadMaterial);
  return topics
    .map((t, i) => `- ${t.title}${materials[i] ? `: ${materials[i]}` : ''}`)
    .join('\n');
}

// La explicación va antes que las opciones: si las escribe sin haber resuelto la
// pregunta, a veces ninguna es la correcta.
const CHOICE = { text: string, explanation: string, options: list(string), correct_index: integer };

/** Lo que devuelve la IA al generar cada tipo de prueba. */
export const QUESTIONS_SCHEMA: Record<TestType, Schema> = {
  alternativas: object({ questions: list(object(CHOICE)) }),
  verdadero_falso: object({
    questions: list(object({ text: string, explanation: string, correct_index: integer })),
  }),
  desarrollo: object({
    questions: list(object({ text: string, expected_concepts: list(string) })),
  }),
};

/** Lo que devuelve al corregir las respuestas de desarrollo. */
export const GRADES_SCHEMA = object({
  results: list(object({ question_id: integer, feedback: string, score: integer })),
  overall_feedback: string,
});

// ── Generación: alternativas ─────────────────────────────────

export function buildAlternativasGenerationPrompt(
  topics: SparkTopic[],
  count: number
): { system: string; user: string } {
  const system = `Eres un generador de pruebas académicas experto. Tu tarea es crear exactamente ${count} preguntas de alternativas (opción múltiple) de alta calidad.

Reglas:
- Si hay que calcular, elige números con los que la cuenta se haga a mano y salga exacta
- explanation: resuelve la pregunta antes de escribir las opciones, con la cuenta paso a paso si la hay, en 1 a 3 oraciones. No nombres las opciones
- options: exactamente 4, sin letra delante. Una es esa respuesta y las otras 3 son incorrectas sin discusión
- correct_index: la posición de la correcta, contando desde 0
- Las incorrectas son errores que cometería alguien que estudió a medias
- Varía la dificultad: mezcla preguntas fáciles, medias y difíciles
- Cubre distintos aspectos y conceptos de los temas dados
- Las preguntas deben evaluar comprensión real, no memorización superficial
- Las 4 opciones tienen un largo parecido: que la correcta no se note por ser la más completa
- Español neutral, sin voseo ni emojis`;

  const user = `Genera ${count} preguntas de alternativas sobre los siguientes temas:\n\n${topicsText(topics)}`;

  return { system, user };
}

// ── Generación: verdadero/falso ──────────────────────────────

export function buildVerdaderoFalsoGenerationPrompt(
  topics: SparkTopic[],
  count: number,
): { system: string; user: string } {
  const system = `Eres un generador de pruebas académicas experto. Tu tarea es crear exactamente ${count} afirmaciones de verdadero/falso de alta calidad.

Reglas:
- explanation: por qué es verdadera o falsa, aclarando el concepto clave en 1 o 2 oraciones
- correct_index es 0 si la afirmación es VERDADERA, 1 si es FALSA
- Mezcla afirmaciones verdaderas y falsas (aproximadamente mitad y mitad)
- Las falsas deben ser plausibles pero claramente erróneas al estudiar bien el tema
- Evita afirmaciones ambiguas ("a veces", "puede que"). Sé categórico
- Cubre distintos aspectos y conceptos de los temas dados
- Español neutral, sin voseo ni emojis`;

  const user = `Genera ${count} afirmaciones de verdadero/falso sobre los siguientes temas:\n\n${topicsText(topics)}`;

  return { system, user };
}

// ── Generación: desarrollo ───────────────────────────────────

export function buildDesarrolloGenerationPrompt(
  topics: SparkTopic[],
  count: number
): { system: string; user: string } {
  const system = `Eres un generador de pruebas académicas experto. Tu tarea es crear exactamente ${count} preguntas de desarrollo (respuesta abierta).

Reglas:
- expected_concepts: de 2 a 5 conceptos clave que se esperan en una respuesta completa
- Las preguntas requieren análisis, síntesis o aplicación (no solo definición literal)
- Mezcla preguntas cortas (1-2 párrafos) y más elaboradas (análisis profundo)
- Los conceptos esperados son guías de evaluación, no tienen que aparecer textualmente
- Español neutral, sin voseo ni emojis`;

  const user = `Genera ${count} preguntas de desarrollo sobre los siguientes temas:\n\n${topicsText(topics)}`;

  return { system, user };
}

// ── Evaluación: desarrollo ───────────────────────────────────

export function buildDesarrolloEvaluationPrompt(
  questions: TestQuestion[],
  answers: TestAnswer[]
): { system: string; user: string } {
  const system = `Eres un profesor universitario evaluando respuestas de desarrollo de un examen. Evalúa con rigor académico pero de forma justa y constructiva.

Para cada pregunta:
- feedback: qué estuvo bien y qué faltó, en 1 o 2 oraciones
- score: de 0 a 100, según los conceptos clave que cubre y lo bien que los explica. Si la respuesta es «no sé» o no dice nada sobre la pregunta, es 0

Al final, overall_feedback: 1 o 2 oraciones con el balance de la prueba.

Háblale de «tú», en español neutral, sin voseo ni emojis.`;

  const pairs = questions
    .map((q) => {
      const respuesta = answers.find((a) => a.question_id === q.id)?.text_answer?.trim();
      return `PREGUNTA ${q.id}: ${q.text}\nConceptos esperados: ${(q.expected_concepts ?? []).join(', ')}\nRESPUESTA DEL ESTUDIANTE:\n${respuesta}`;
    })
    .join('\n\n---\n\n');

  const user = `Evalúa las siguientes respuestas de desarrollo:\n\n${pairs}`;

  return { system, user };
}
