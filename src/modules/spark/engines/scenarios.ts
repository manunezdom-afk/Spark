// Escenas listas para «Caso real». El primero es el que se usa cuando la
// persona empieza sin elegir.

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
  id: string;
  label: string;
  description: string;
  Icon: LucideIcon;
  persona: string;
  scenario: string;
}

export const ROLEPLAY_SCENARIOS: RoleplayScenario[] = [
  {
    id: 'demanding_professor',
    label: 'Profesor exigente',
    description: 'Examen oral, sin rodeos.',
    Icon: GraduationCap,
    persona:
      'Profesor universitario exigente. Si la respuesta no es precisa, repregunta hasta encontrar el vacío. Penaliza la jerga vacía.',
    scenario:
      'Examen oral sobre el tema. Pregunta y exige rigor académico. Si dudas o repites sin entender, baja la nota.',
  },
  {
    id: 'skeptical_client',
    label: 'Cliente escéptico',
    description: 'Pide pruebas antes de creerte.',
    Icon: Briefcase,
    persona:
      'Cliente potencial escéptico. No le interesan las promesas: busca pruebas concretas y casos reales antes de decidir.',
    scenario:
      'Reunión de 10 minutos. Tú aplicas el tema para resolverle algo concreto y él busca razones para decir que no.',
  },
  {
    id: 'interviewer',
    label: 'Entrevistador',
    description: 'Distingue a quien entiende de quien memorizó.',
    Icon: ClipboardList,
    persona:
      'Entrevistador de una empresa exigente. Hace preguntas trampa para distinguir a quien memorizó de quien entiende.',
    scenario:
      'Entrevista para el trabajo que quieres. Pregunta sobre el tema y profundiza donde ve dudas.',
  },
  {
    id: 'junior_colleague',
    label: 'Compañero nuevo',
    description: 'Necesita entenderlo desde cero.',
    Icon: UserCheck,
    persona:
      'Compañero que acaba de llegar y necesita entender el tema desde cero. Pregunta lo obvio y, si usas jerga, te pide que lo digas de otra forma.',
    scenario:
      'Tienes 10 minutos para explicarle el tema de modo que mañana pueda aportar. Sin diapositivas, solo conversación.',
  },
  {
    id: 'manager',
    label: 'Jefe con dudas',
    description: 'Tiene que defender tu idea ante otros.',
    Icon: ShieldCheck,
    persona:
      'Tu jefe directo. Tiene que justificar tu propuesta ante un comité y te pide cubrir los puntos débiles antes de exponerla.',
    scenario:
      'Reunión a solas de 15 minutos. Pregunta por qué tu enfoque es el correcto, qué riesgos tiene y cómo responderías a las objeciones obvias.',
  },
  {
    id: 'investor',
    label: 'Inversionista frío',
    description: 'Solo le importan los números.',
    Icon: TrendingUp,
    persona:
      'Inversionista frío. No le interesan las emociones: solo los costos, el mercado y qué te hace distinto.',
    scenario:
      'Presentación de 5 minutos. Tú vendes la idea aplicando el tema y él busca grietas en tu lógica.',
  },
];
