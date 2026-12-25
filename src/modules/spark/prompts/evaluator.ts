import { integer, list, object, oneOf, string, stringOrNull } from '@/lib/ai/schema';

import type {
  DetectedCard,
  DetectedError,
  EngineContext,
  ErrorType,
  LearningEngine,
  SessionEvaluation,
  SparkSessionTurn,
} from '../types';
import { ENGINE_LABELS } from '../engines/catalog';

// ── Evaluación final de una sesión ───────────────────────────
// Lee la sesión completa y deja tres cosas: una nota con su porqué, los
// huecos detectados (página Errores) y las tarjetas que los trabajan
// (Repaso). Así cada sesión, con cualquier método, alimenta lo que sigue.

export function buildEvaluatorPrompt(
  engine: LearningEngine,
  ctx: EngineContext,
  turns: SparkSessionTurn[]
): { system: string; user: string } {
  const topicTitles = ctx.topics.map((t) => `«${t.title}»`).join(', ');
  const openErrors = ctx.error_patterns.filter((e) => !e.is_resolved);

  const system = `Eres un evaluador objetivo de sesiones de aprendizaje activo.

Acabas de leer una sesión de "${ENGINE_LABELS[engine]}" sobre: ${topicTitles}.

Tu tarea es evaluar al estudiante y dejar preparado su repaso. No conversas.

# QUÉ EVALUAR

${EVAL_CRITERIA[engine]}

- Evalúa solo lo que escribió el estudiante, no lo que dijo Nova.
- Sé exigente y justo: 50–60 es comprensión funcional pero superficial; 90 o más, dominio demostrado.
- Una sesión corta puede tener buena nota si lo que respondió es bueno.
- Pedir una pista o conceder un punto con honestidad no resta.

# QUÉ DEVOLVER

- **score**: entero de 0 a 100.
- **breakdown**: de 3 a 4 criterios con su valor entero de 0 a 100.
- **feedback**: 2 a 4 oraciones directas y concretas, hablándole de «tú» y empezando por el verbo («Explicaste bien…», no «Tú explicaste…»): qué quedó firme, qué hueco sigue abierto y qué hacer con él.
- **errors**: de 0 a 3 huecos que le quitarían puntos en una prueba de este tema, con evidencia en lo que escribió. No cuentan los matices, las simplificaciones correctas ni los detalles que nadie le preguntó. \`description\` en tercera persona y en menos de 110 caracteres («Confunde la causa con el efecto en…»). \`example\` cita o resume lo que dijo, hablándole de «tú» («Dijiste que…»). Si no hubo errores, lista vacía.
  Tipos: conceptual (entendió mal una idea), causal (falla el porqué), factual (dato equivocado), application (no supo usarlo), omission (dejó fuera algo esencial).
- **cards**: exactamente 3 tarjetas sobre lo que más le costó. La pregunta se entiende sola, sin haber visto la sesión (nada de «en este problema» ni «en el caso 2»); la respuesta cabe en 1 a 3 oraciones.
${ctx.topics.length > 1 ? '- En cada error y tarjeta, **topic** es el título exacto del tema al que pertenece.' : '- **topic** va siempre en null.'}
${openErrors.length ? `- **overcome**: números de estos errores anteriores que el estudiante demostró haber superado en esta sesión. Solo con evidencia clara.\n${openErrors.map((e, i) => `  ${i + 1}. ${e.description}`).join('\n')}` : '- **overcome** va siempre como lista vacía.'}

Todo en español neutral con «tú», sin voseo ni emojis.`;

  const transcript = turns
    .filter((t) => t.payload?.type !== 'score')
    .map(renderTurn)
    .join('\n\n---\n\n');

  return { system, user: `Sesión completa:\n\n${transcript}\n\n---\n\nEvalúa al estudiante.` };
}

// Las preguntas, objeciones y errores plantados viven en el payload, no en
// el texto: sin él, el evaluador leería respuestas sin saber a qué responden.
function renderTurn(turn: SparkSessionTurn): string {
  if (turn.role === 'user') return `[Estudiante]\n${turn.content}`;
  const detail = turn.payload ? `\nDatos del turno: ${JSON.stringify(turn.payload)}` : '';
  return `[Nova]\n${turn.content}${detail}`;
}

const EVAL_CRITERIA: Record<LearningEngine, string> = {
  socratic: `1. Profundidad: ¿pasó del dato al porqué, y del porqué a sus límites?
2. Persistencia: ¿lo intentó cuando la pregunta era difícil?
3. Construcción propia: ¿elaboró ideas suyas o recitó definiciones?`,

  feynman: `1. Sencillez: ¿lo explicó sin tecnicismos o aclarando los que usó?
2. Ejemplos: ¿usó comparaciones cotidianas que ayudan a entender?
3. Exactitud: ¿lo que explicó es correcto y toca lo esencial?`,

  contrast: `1. Criterio: ¿cuántos casos clasificó bien? (están en su mensaje; los correctos, en «Datos del turno»)
2. La diferencia: ¿la que escribió separa las dos ideas de verdad, o describe solo una?
3. Precisión: ¿usa bien los nombres y las características de cada idea?
Las líneas «Caso N» las escribe la app, no quien estudia. Lo suyo es la diferencia con sus palabras.`,

  practice: `1. Procedimiento: ¿eligió y siguió los pasos correctos?
2. Exactitud: ¿llegó al resultado o a la conclusión correcta?
3. Autonomía: ¿se sostuvo cuando ya no tenía el ejemplo ni los pasos hechos? El último ejercicio pesa más que el primero.`,

  oral: `1. Contenido: ¿dijo lo que se esperaba en cada pregunta? (compáralo con \`prior_expected\` en «Datos del turno»)
2. Exactitud: ¿lo que dijo es correcto?
3. Desarrollo: ¿explicó y justificó, o soltó palabras clave?
Pudo responder dictando: no evalúes la ortografía, las muletillas ni el orden de las frases.`,

  debugger: `1. Detección: ¿cuántos de los errores plantados encontró? (compáralos con «Datos del turno»)
2. Precisión: ¿evitó marcar como error lo que estaba bien? Cada oración de su revisión la marcó como error, aunque diga que dudaba: si no es una de las plantadas y es correcta, es una falsa alarma
3. Diagnóstico, solo si anotó algún porqué: ¿era correcto?
Anotar el porqué es opcional: si no lo hizo, no resta ni se menciona. Las oraciones de su revisión las copia la app, no quien estudia.`,

  // De memoria y Completar no usan a Nova.
  recall: '',
  cloze: '',

  // Ya no se ofrecen: es para terminar una sesión que quedó abierta.
  devils_advocate: `1. Solidez: ¿defendió con razones y evidencia, no con repeticiones?
2. Manejo de la objeción: ¿respondió a lo que se le planteó?
3. Honestidad intelectual: ¿reconoció lo que era cierto en la objeción?`,

  bridge_builder: `1. Criterio: ¿distinguió las conexiones reales de las forzadas?
2. Justificación: ¿explicó el mecanismo o se quedó en la superficie?
3. Aporte propio: ¿extendió o corrigió alguna conexión con algo suyo?`,

  roleplay: `1. Aplicación: ¿usó los conceptos del tema para decidir, no solo los nombró?
2. Lectura de la situación: ¿respondió a lo que necesitaba la otra persona?
3. Decisión: ¿tomó una posición concreta y la defendió?`,

  // Las pruebas se corrigen en /api/tests/submit.
  test_alternativas: '',
  test_desarrollo: '',
};

// ── La respuesta ─────────────────────────────────────────────

const ERROR_TYPES: ErrorType[] = ['conceptual', 'causal', 'factual', 'application', 'omission'];

/** Los huecos y los criterios van antes que la nota: que salga de ellos. */
export const EVALUATION_SCHEMA = object({
  errors: list(
    object({ type: oneOf(ERROR_TYPES), description: string, example: string, topic: stringOrNull }),
  ),
  breakdown: list(object({ criterion: string, value: integer })),
  score: integer,
  feedback: string,
  cards: list(object({ front: string, back: string, hint: stringOrNull, topic: stringOrNull })),
  overcome: list(integer),
});

const MAX_ERRORS = 3;
const MAX_CARDS = 5;

function text(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  const clean = value.trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

function percent(value: unknown): number | null {
  const n = typeof value === 'string' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n)) return null;
  return Math.max(0, Math.min(100, Math.round(n)));
}

const records = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value)
    ? value.filter((v): v is Record<string, unknown> => typeof v === 'object' && v !== null)
    : [];

/**
 * Convierte lo que devolvió el evaluador en datos seguros de guardar.
 * Devuelve null si no hay una nota utilizable; lo demás se limpia o se
 * descarta sin tumbar la evaluación.
 */
export function parseEvaluation(raw: unknown): SessionEvaluation | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const data = raw as Record<string, unknown>;
  const score = percent(data.score);
  const feedback = text(data.feedback, 1200);
  if (score === null || !feedback) return null;

  const breakdown = records(data.breakdown).flatMap((item) => {
    const criterion = text(item.criterion, 60);
    const value = percent(item.value);
    return criterion && value !== null ? [{ criterion, value }] : [];
  });

  const errors: DetectedError[] = records(data.errors).flatMap((item) => {
    const description = text(item.description, 200);
    if (!description) return [];
    const type = ERROR_TYPES.find((t) => t === item.type) ?? 'conceptual';
    return [{
      type,
      description,
      example: text(item.example, 400) || null,
      topic: text(item.topic, 200) || null,
    }];
  });

  const cards: DetectedCard[] = records(data.cards).flatMap((item) => {
    const front = text(item.front, 400);
    const back = text(item.back, 900);
    if (!front || !back) return [];
    return [{
      front,
      back,
      hint: text(item.hint, 200) || null,
      topic: text(item.topic, 200) || null,
    }];
  });

  const overcome = (Array.isArray(data.overcome) ? data.overcome : []).filter(
    (n): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0,
  );

  return {
    score: { type: 'score', score, breakdown, feedback },
    errors: errors.slice(0, MAX_ERRORS),
    cards: cards.slice(0, MAX_CARDS),
    overcome,
  };
}
