// La identidad visual de cada método: su ícono, sus colores y lo que hace Nova
// mientras se la espera. La usan la sesión, el resultado y las tarjetas.

import {
  Baby,
  Brain,
  Bug,
  Drama,
  GraduationCap,
  HelpCircle,
  ListChecks,
  PencilRuler,
  Scale,
  Spline,
  Swords,
  TextCursorInput,
  type LucideIcon,
} from 'lucide-react';

import { hexToRgba } from '@/lib/utils/color';

import type { LearningEngine } from '../types';

export interface EngineTheme {
  Icon: LucideIcon;
  /** El color del método: bordes, marcas y avance. */
  accent: string;
  /** El mismo, más oscuro: el acento es muy claro para texto pequeño. */
  ink: string;
  /** Fondo de la cabecera de la sesión. */
  headerGradient: string;
  /** Fondo suave de una tarjeta. */
  stageGradient: string;
  /** Halo detrás del ícono, mientras se espera. */
  stageGlow: string;
  /** Botones y nota final: el texto blanco se lee bien encima. */
  coachGradient: string;
  /** Qué está haciendo Nova: «Nova está preparando…». */
  streamingLabel: string;
}

interface Look {
  Icon: LucideIcon;
  accent: string;
  ink: string;
  /** El color con el que se mezcla el acento en los fondos. */
  blend: string;
  /** De un color a otro, los dos oscuros. */
  coach: [string, string];
  streaming?: string;
}

function theme({ Icon, accent, ink, blend, coach, streaming = 'está pensando' }: Look): EngineTheme {
  return {
    Icon,
    accent,
    ink,
    headerGradient: `linear-gradient(120deg, ${hexToRgba(accent, 0.19)} 0%, ${hexToRgba(blend, 0.1)} 55%, rgba(255,255,255,0) 100%)`,
    stageGradient: `linear-gradient(135deg, ${hexToRgba(accent, 0.11)} 0%, ${hexToRgba(blend, 0.06)} 45%, rgba(255,255,255,0.02) 100%)`,
    stageGlow: `radial-gradient(circle at 50% 50%, ${hexToRgba(accent, 0.32)} 0%, ${hexToRgba(blend, 0.16)} 45%, transparent 70%)`,
    coachGradient: `linear-gradient(90deg, ${coach.join(', ')})`,
    streamingLabel: streaming,
  };
}

const TEST_THEME = theme({
  Icon: ListChecks,
  accent: '#16A34A',
  ink: '#15803D',
  blend: '#84CC16',
  coach: ['#15803D', '#4D7C0F'],
  streaming: 'está preparando las preguntas',
});

const THEMES: Record<LearningEngine, EngineTheme> = {
  socratic: theme({
    Icon: HelpCircle,
    accent: '#8B5CF6',
    ink: '#6D28D9',
    blend: '#D946EF',
    coach: ['#7C3AED', '#C026D3'],
    streaming: 'está pensando la siguiente pregunta',
  }),
  feynman: theme({
    Icon: Baby,
    accent: '#10B981',
    ink: '#047857',
    blend: '#34D399',
    coach: ['#047857', '#0E7490'],
    streaming: 'está escuchando tu explicación',
  }),
  contrast: theme({
    Icon: Scale,
    accent: '#0891B2',
    ink: '#0E7490',
    blend: '#0EA5E9',
    coach: ['#0E7490', '#0369A1'],
    streaming: 'está revisando tu diferencia',
  }),
  recall: theme({
    Icon: Brain,
    accent: '#2563EB',
    ink: '#1D4ED8',
    blend: '#6366F1',
    coach: ['#1D4ED8', '#4338CA'],
  }),
  cloze: theme({
    Icon: TextCursorInput,
    accent: '#C026D3',
    ink: '#A21CAF',
    blend: '#EC4899',
    coach: ['#A21CAF', '#DB2777'],
  }),
  practice: theme({
    Icon: PencilRuler,
    accent: '#D97706',
    ink: '#B45309',
    blend: '#F59E0B',
    coach: ['#B45309', '#C2410C'],
    streaming: 'está corrigiendo tu ejercicio',
  }),
  oral: theme({
    Icon: GraduationCap,
    accent: '#BE123C',
    ink: '#9F1239',
    blend: '#E11D48',
    coach: ['#BE123C', '#E11D48'],
    streaming: 'está evaluando tu respuesta',
  }),
  debugger: theme({
    Icon: Bug,
    accent: '#EA580C',
    ink: '#C2410C',
    blend: '#DC2626',
    coach: ['#C2410C', '#DC2626'],
    streaming: 'está escondiendo los errores',
  }),

  // Ya no se ofrecen: sus colores son los de antes para que el historial siga igual.
  devils_advocate: theme({
    Icon: Swords,
    accent: '#BE123C',
    ink: '#9F1239',
    blend: '#E11D48',
    coach: ['#BE123C', '#E11D48'],
    streaming: 'está preparando su objeción',
  }),
  bridge_builder: theme({
    Icon: Spline,
    accent: '#0891B2',
    ink: '#0E7490',
    blend: '#0EA5E9',
    coach: ['#0E7490', '#0369A1'],
    streaming: 'está buscando la conexión',
  }),
  roleplay: theme({
    Icon: Drama,
    accent: '#D97706',
    ink: '#B45309',
    blend: '#F59E0B',
    coach: ['#B45309', '#C2410C'],
    streaming: 'está entrando en personaje',
  }),

  test_alternativas: TEST_THEME,
  test_desarrollo: TEST_THEME,
};

export const getEngineTheme = (engine: LearningEngine): EngineTheme => THEMES[engine];
