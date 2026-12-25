// Nombres, descripciones y límites de cada método.

import type { CreateSessionRequest, LearningEngine } from '../types';

/** Los métodos que se ofrecen, según para qué sirven. Las pruebas van aparte. */
export const METHOD_GROUPS = [
  { purpose: 'Para entender', engines: ['socratic', 'feynman', 'contrast'] },
  { purpose: 'Para recordar', engines: ['recall', 'cloze'] },
  { purpose: 'Para la prueba', engines: ['practice', 'oral', 'debugger'] },
] as const satisfies readonly { purpose: string; engines: readonly LearningEngine[] }[];

export type MethodEngine = (typeof METHOD_GROUPS)[number]['engines'][number];

export const METHOD_ENGINES: readonly MethodEngine[] = METHOD_GROUPS.flatMap(
  (group): readonly MethodEngine[] => group.engines,
);

/** Los que ya no se ofrecen siguen en el historial, pero no se empiezan de nuevo. */
export const isOffered = (engine: LearningEngine): engine is MethodEngine =>
  METHOD_ENGINES.some((method) => method === engine);

/** Lo que suele durar una sesión, en minutos. */
export const METHOD_MINUTES: Record<MethodEngine, number> = {
  socratic: 8,
  feynman:  7,
  contrast: 6,
  recall:   5,
  cloze:    4,
  practice: 10,
  oral:     8,
  debugger: 6,
};

/** Cuántos temas admite cada método. Fuente única para servidor y pantallas. */
export const MAX_TOPICS: Record<MethodEngine, number> = {
  socratic: 2,
  feynman:  2,
  contrast: 2,
  recall:   1,
  cloze:    1,
  practice: 1,
  oral:     3,
  debugger: 2,
};

export const MAX_TEST_TOPICS = 5;

export const ENGINE_LABELS: Record<LearningEngine, string> = {
  socratic:           'Preguntas guiadas',
  feynman:            'Método Feynman',
  contrast:           'Comparar',
  recall:             'De memoria',
  cloze:              'Completar',
  practice:           'Resolver ejercicios',
  oral:               'Examen oral',
  debugger:           'Cazar errores',
  devils_advocate:    'Defender postura',
  bridge_builder:     'Conectar temas',
  roleplay:           'Caso real',
  test_alternativas:  'Prueba de alternativas',
  test_desarrollo:    'Prueba de desarrollo',
};

export const METHOD_DESCRIPTIONS: Record<MethodEngine, string> = {
  socratic: 'Responde por qués cada vez más hondos hasta que la idea sea tuya.',
  feynman:  'Explícale el tema a un niño de 10 años, sin tecnicismos.',
  contrast: 'Distingue dos ideas que se parecen, caso por caso.',
  recall:   'Escribe lo que recuerdas sin mirar y compáralo con tus apuntes.',
  cloze:    'Llena los huecos de tus propios apuntes hasta que salgan todos.',
  practice: 'Mira uno resuelto y haz los siguientes, cada vez con menos ayuda.',
  oral:     'Responde cuatro preguntas de examen y mira qué esperaban oír.',
  debugger: 'Encuentra los 3 errores escondidos en un texto sobre tu tema.',
};

/** De memoria y Completar salen de los apuntes: no gastan respuestas ni necesitan a Nova. */
export const usesNova = (engine: LearningEngine): boolean =>
  engine !== 'recall' && engine !== 'cloze';

/** «5 min · sin IA»: lo que cuesta empezar. */
export const methodDetail = (engine: MethodEngine): string =>
  `${METHOD_MINUTES[engine]} min${usesNova(engine) ? '' : ' · sin IA'}`;

/** Por qué no se puede empezar esta sesión, dicho para la persona; null si está bien. */
export function sessionProblem({ engine, topic_ids }: CreateSessionRequest): string | null {
  if (!isOffered(engine)) return 'Elige un método para entrenar.';
  const count = new Set(topic_ids).size;
  if (!count) return 'Elige un tema para entrenar.';
  const max = MAX_TOPICS[engine];
  if (count > max) {
    return `${ENGINE_LABELS[engine]} admite como máximo ${max} ${max === 1 ? 'tema' : 'temas'}.`;
  }
  return null;
}
