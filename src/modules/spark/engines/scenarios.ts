// Los personajes que ofrecía «Caso real». Las sesiones de antes guardan sus
// instrucciones para Nova: aquí está cómo se llama cada uno.

import {
  Briefcase,
  ClipboardList,
  GraduationCap,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';

export interface RoleplayScenario {
  label: string;
  description: string;
  Icon: LucideIcon;
  /** Tal como se guardó en la sesión. */
  persona: string;
}

export const ROLEPLAY_SCENARIOS: RoleplayScenario[] = [
  {
    label: 'Profesor exigente',
    description: 'Examen oral, sin rodeos.',
    Icon: GraduationCap,
    persona:
      'Profesor universitario exigente. Si la respuesta no es precisa, repregunta hasta encontrar el vacío. Penaliza la jerga vacía.',
  },
  {
    label: 'Cliente escéptico',
    description: 'Pide pruebas antes de creerte.',
    Icon: Briefcase,
    persona:
      'Cliente potencial escéptico. No le interesan las promesas: busca pruebas concretas y casos reales antes de decidir.',
  },
  {
    label: 'Entrevistador',
    description: 'Distingue a quien entiende de quien memorizó.',
    Icon: ClipboardList,
    persona:
      'Entrevistador de una empresa exigente. Hace preguntas trampa para distinguir a quien memorizó de quien entiende.',
  },
  {
    label: 'Compañero nuevo',
    description: 'Necesita entenderlo desde cero.',
    Icon: UserCheck,
    persona:
      'Compañero que acaba de llegar y necesita entender el tema desde cero. Pregunta lo obvio y, si usas jerga, te pide que lo digas de otra forma.',
  },
  {
    label: 'Jefe con dudas',
    description: 'Tiene que defender tu idea ante otros.',
    Icon: ShieldCheck,
    persona:
      'Tu jefe directo. Tiene que justificar tu propuesta ante un comité y te pide cubrir los puntos débiles antes de exponerla.',
  },
  {
    label: 'Inversionista frío',
    description: 'Solo le importan los números.',
    Icon: TrendingUp,
    persona:
      'Inversionista frío. No le interesan las emociones: solo los costos, el mercado y qué te hace distinto.',
  },
];
