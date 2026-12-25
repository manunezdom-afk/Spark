// ── Engine themes ───────────────────────────────────────────────────
// Visual identity per learning engine. Each theme drives the session
// shell, challenge card, intro stage and input. Keep these stable —
// changing a key here will affect every session view and route that
// references them via `getEngineTheme()`.

import {
  Brain,
  Bug,
  Drama,
  HelpCircle,
  ListChecks,
  Spline,
  Swords,
  Baby,
  type LucideIcon,
} from 'lucide-react';

import type { LearningEngine } from '../types';

export interface EngineTheme {
  /** Lucide icon used in the shell + intro stage */
  Icon: LucideIcon;
  /** Single accent color used for borders, badges, progress fills */
  accent: string;
  /** Darker accent for small text: the plain accent is too light on paper */
  ink: string;
  /** Soft tint applied to the conversation surface */
  tint: string;
  /** Background gradient for the engine header strip */
  headerGradient: string;
  /** Background gradient for the intro / stage card */
  stageGradient: string;
  /** Glow / radial used behind the stage icon */
  stageGlow: string;
  /** Method gradient for buttons and the result hero: white text is readable on it */
  coachGradient: string;
  /** One-word vibe — used as a tagline above the engine name */
  vibe: string;
  /** Short description of the act inside the session (≤ ~70 chars) */
  pitch: string;
  /** Engine-specific verb for what Nova is doing during streaming */
  streamingLabel: string;
  /** Border color used by ChallengeCard left rail */
  borderColor: string;
  /** Decoration motif rendered inside the intro stage */
  motif: 'rings' | 'scan' | 'crossed' | 'network' | 'spotlight' | 'checklist';
}

const THEMES: Record<Exclude<LearningEngine, 'test_alternativas' | 'test_desarrollo'>, EngineTheme> = {
  socratic: {
    Icon: HelpCircle,
    accent: '#8B5CF6',
    ink: '#6D28D9',
    tint: 'rgba(139, 92, 246, 0.05)',
    headerGradient:
      'linear-gradient(120deg, rgba(139,92,246,0.18) 0%, rgba(217,70,239,0.10) 55%, rgba(255,255,255,0) 100%)',
    stageGradient:
      'linear-gradient(135deg, rgba(139,92,246,0.10) 0%, rgba(217,70,239,0.06) 45%, rgba(255,255,255,0.02) 100%)',
    stageGlow:
      'radial-gradient(circle at 50% 50%, rgba(139,92,246,0.32) 0%, rgba(217,70,239,0.16) 45%, transparent 70%)',
    coachGradient: 'linear-gradient(90deg, #7C3AED, #C026D3)',
    vibe: 'Por qué, y por qué otra vez',
    pitch: 'Solo preguntas. Tú llegas a la respuesta.',
    streamingLabel: 'está pensando la siguiente pregunta',
    borderColor: 'rgba(139, 92, 246, 0.55)',
    motif: 'rings',
  },
  debugger: {
    Icon: Bug,
    accent: '#EA580C',
    ink: '#C2410C',
    tint: 'rgba(234, 88, 12, 0.05)',
    headerGradient:
      'linear-gradient(120deg, rgba(234,88,12,0.20) 0%, rgba(220,38,38,0.10) 55%, rgba(255,255,255,0) 100%)',
    stageGradient:
      'linear-gradient(135deg, rgba(234,88,12,0.12) 0%, rgba(220,38,38,0.06) 45%, rgba(255,255,255,0.02) 100%)',
    stageGlow:
      'radial-gradient(circle at 50% 50%, rgba(234,88,12,0.34) 0%, rgba(220,38,38,0.16) 45%, transparent 70%)',
    coachGradient: 'linear-gradient(90deg, #C2410C, #DC2626)',
    vibe: 'Ojo de detective',
    pitch: 'Encuentra los errores ocultos en el texto.',
    streamingLabel: 'está escondiendo los errores',
    borderColor: 'rgba(234, 88, 12, 0.55)',
    motif: 'scan',
  },
  devils_advocate: {
    Icon: Swords,
    accent: '#BE123C',
    ink: '#9F1239',
    tint: 'rgba(190, 18, 60, 0.05)',
    headerGradient:
      'linear-gradient(120deg, rgba(190,18,60,0.20) 0%, rgba(225,29,72,0.10) 55%, rgba(255,255,255,0) 100%)',
    stageGradient:
      'linear-gradient(135deg, rgba(190,18,60,0.12) 0%, rgba(225,29,72,0.06) 45%, rgba(255,255,255,0.02) 100%)',
    stageGlow:
      'radial-gradient(circle at 50% 50%, rgba(190,18,60,0.34) 0%, rgba(225,29,72,0.16) 45%, transparent 70%)',
    coachGradient: 'linear-gradient(90deg, #BE123C, #E11D48)',
    vibe: 'Debate a dos rondas',
    pitch: 'Sostén una idea mientras Nova la pone a prueba.',
    streamingLabel: 'está preparando su objeción',
    borderColor: 'rgba(190, 18, 60, 0.55)',
    motif: 'crossed',
  },
  bridge_builder: {
    Icon: Spline,
    accent: '#0891B2',
    ink: '#0E7490',
    tint: 'rgba(8, 145, 178, 0.05)',
    headerGradient:
      'linear-gradient(120deg, rgba(8,145,178,0.20) 0%, rgba(14,165,233,0.10) 55%, rgba(255,255,255,0) 100%)',
    stageGradient:
      'linear-gradient(135deg, rgba(8,145,178,0.12) 0%, rgba(14,165,233,0.06) 45%, rgba(255,255,255,0.02) 100%)',
    stageGlow:
      'radial-gradient(circle at 50% 50%, rgba(8,145,178,0.30) 0%, rgba(14,165,233,0.14) 45%, transparent 70%)',
    coachGradient: 'linear-gradient(90deg, #0E7490, #0369A1)',
    vibe: 'Une dos ideas',
    pitch: 'Conecta ideas de temas distintos.',
    streamingLabel: 'está buscando la conexión',
    borderColor: 'rgba(8, 145, 178, 0.55)',
    motif: 'network',
  },
  roleplay: {
    Icon: Drama,
    accent: '#D97706',
    ink: '#B45309',
    tint: 'rgba(217, 119, 6, 0.05)',
    headerGradient:
      'linear-gradient(120deg, rgba(217,119,6,0.20) 0%, rgba(245,158,11,0.10) 55%, rgba(255,255,255,0) 100%)',
    stageGradient:
      'linear-gradient(135deg, rgba(217,119,6,0.12) 0%, rgba(245,158,11,0.06) 45%, rgba(255,255,255,0.02) 100%)',
    stageGlow:
      'radial-gradient(circle at 50% 50%, rgba(217,119,6,0.34) 0%, rgba(245,158,11,0.16) 45%, transparent 70%)',
    coachGradient: 'linear-gradient(90deg, #B45309, #C2410C)',
    vibe: 'Una escena real',
    pitch: 'Aplica lo que sabes con un personaje real.',
    streamingLabel: 'está entrando en personaje',
    borderColor: 'rgba(217, 119, 6, 0.55)',
    motif: 'spotlight',
  },
  feynman: {
    Icon: Baby,
    accent: '#10B981',
    ink: '#047857',
    tint: 'rgba(16, 185, 129, 0.05)',
    headerGradient:
      'linear-gradient(120deg, rgba(16,185,129,0.18) 0%, rgba(52,211,153,0.10) 55%, rgba(255,255,255,0) 100%)',
    stageGradient:
      'linear-gradient(135deg, rgba(16,185,129,0.10) 0%, rgba(52,211,153,0.06) 45%, rgba(255,255,255,0.02) 100%)',
    stageGlow:
      'radial-gradient(circle at 50% 50%, rgba(16,185,129,0.32) 0%, rgba(52,211,153,0.16) 45%, transparent 70%)',
    coachGradient: 'linear-gradient(90deg, #047857, #0E7490)',
    vibe: 'Explícalo fácil',
    pitch: 'Explícaselo a un niño de 10 años, sin tecnicismos.',
    streamingLabel: 'está escuchando tu explicación',
    borderColor: 'rgba(16, 185, 129, 0.55)',
    motif: 'rings',
  },
  recall: {
    Icon: Brain,
    accent: '#2563EB',
    ink: '#1D4ED8',
    tint: 'rgba(37, 99, 235, 0.05)',
    headerGradient:
      'linear-gradient(120deg, rgba(37,99,235,0.18) 0%, rgba(99,102,241,0.10) 55%, rgba(255,255,255,0) 100%)',
    stageGradient:
      'linear-gradient(135deg, rgba(37,99,235,0.10) 0%, rgba(99,102,241,0.06) 45%, rgba(255,255,255,0.02) 100%)',
    stageGlow:
      'radial-gradient(circle at 50% 50%, rgba(37,99,235,0.30) 0%, rgba(99,102,241,0.16) 45%, transparent 70%)',
    coachGradient: 'linear-gradient(90deg, #1D4ED8, #4338CA)',
    vibe: 'Sin mirar',
    pitch: 'Escribe lo que recuerdas y mira qué faltó.',
    streamingLabel: 'está comparando con tus apuntes',
    borderColor: 'rgba(37, 99, 235, 0.55)',
    motif: 'rings',
  },
};

const TEST_THEME: EngineTheme = {
  Icon: ListChecks,
  accent: '#16A34A',
  ink: '#15803D',
  tint: 'rgba(22, 163, 74, 0.05)',
  headerGradient:
    'linear-gradient(120deg, rgba(22,163,74,0.18) 0%, rgba(132,204,22,0.10) 55%, rgba(255,255,255,0) 100%)',
  stageGradient:
    'linear-gradient(135deg, rgba(22,163,74,0.10) 0%, rgba(132,204,22,0.06) 45%, rgba(255,255,255,0.02) 100%)',
  stageGlow:
    'radial-gradient(circle at 50% 50%, rgba(22,163,74,0.30) 0%, rgba(132,204,22,0.14) 45%, transparent 70%)',
  coachGradient: 'linear-gradient(90deg, #15803D, #4D7C0F)',
  vibe: 'Mide lo que sabes',
  pitch: 'Genera una prueba con IA y revisa tu nota.',
  streamingLabel: 'está preparando las preguntas',
  borderColor: 'rgba(22, 163, 74, 0.55)',
  motif: 'checklist',
};

export function getEngineTheme(engine: LearningEngine): EngineTheme {
  if (engine === 'test_alternativas' || engine === 'test_desarrollo') return TEST_THEME;
  return THEMES[engine];
}
