// Nombres, descripciones y límites de cada método.

import type { CreateSessionRequest, LearningEngine } from '../types';

/** Los métodos, en el orden en que se ofrecen. Las pruebas van aparte. */
export const METHOD_ENGINES = [
  'socratic',
  'debugger',
  'feynman',
  'devils_advocate',
  'bridge_builder',
  'roleplay',
  'recall',
] as const satisfies readonly LearningEngine[];

export type MethodEngine = (typeof METHOD_ENGINES)[number];

/** Lo que suele durar una sesión, en minutos. */
export const METHOD_MINUTES: Record<MethodEngine, number> = {
  socratic: 8,
  debugger: 6,
  feynman: 7,
  devils_advocate: 8,
  bridge_builder: 8,
  roleplay: 10,
  recall: 5,
};

/** Cuántos temas admite cada método. Fuente única para servidor y pantallas. */
export const ENGINE_TOPIC_LIMITS: Record<LearningEngine, { min: number; max: number }> = {
  debugger:           { min: 1, max: 2 },
  devils_advocate:    { min: 1, max: 1 },
  roleplay:           { min: 1, max: 3 },
  bridge_builder:     { min: 2, max: 6 },
  socratic:           { min: 1, max: 2 },
  feynman:            { min: 1, max: 2 },
  recall:             { min: 1, max: 1 },
  test_alternativas:  { min: 1, max: 5 },
  test_desarrollo:    { min: 1, max: 5 },
};

export const ENGINE_LABELS: Record<LearningEngine, string> = {
  debugger:           'Cazar errores',
  devils_advocate:    'Defender postura',
  roleplay:           'Caso real',
  bridge_builder:     'Conectar temas',
  socratic:           'Preguntas guiadas',
  feynman:            'Método Feynman',
  recall:             'De memoria',
  test_alternativas:  'Prueba de alternativas',
  test_desarrollo:    'Prueba de desarrollo',
};

export const ENGINE_DESCRIPTIONS: Record<LearningEngine, string> = {
  debugger:           'Encuentra los 3 errores escondidos en un texto sobre tu tema.',
  devils_advocate:    'Sostén una postura mientras Nova la pone a prueba.',
  roleplay:           'Resuelve una situación realista hablando con un personaje.',
  bridge_builder:     'Descubre qué une a dos temas que creías separados.',
  socratic:           'Responde por qués cada vez más hondos hasta que la idea sea tuya.',
  feynman:            'Explícale el tema a un niño de 10 años, sin tecnicismos.',
  recall:             'Escribe lo que recuerdas sin mirar y compáralo con tus apuntes.',
  test_alternativas:  'Preguntas de opción múltiple con corrección al instante.',
  test_desarrollo:    'Preguntas abiertas que Nova corrige según las ideas clave.',
};

/** De memoria se compara con los apuntes: no gasta respuestas ni necesita a Nova. */
export const usesNova = (engine: LearningEngine): boolean => engine !== 'recall';

/** Por qué no se puede empezar esta sesión, dicho para la persona; null si está bien. */
export function sessionProblem({ engine, topic_ids, persona }: CreateSessionRequest): string | null {
  if (!METHOD_ENGINES.some((method) => method === engine)) return 'Elige un método para entrenar.';
  const { min, max } = ENGINE_TOPIC_LIMITS[engine];
  const label = ENGINE_LABELS[engine];
  const count = new Set(topic_ids).size;
  if (!count) return 'Elige un tema para entrenar.';
  if (count < min) return `${label} necesita al menos ${min} temas.`;
  if (count > max) return `${label} admite como máximo ${max} ${max === 1 ? 'tema' : 'temas'}.`;
  if (engine === 'roleplay' && !persona?.trim()) return 'Caso real necesita un personaje.';
  return null;
}
