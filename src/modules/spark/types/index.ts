// ── Core domain types for the Spark learning engine ─────────

import type { NotesPart } from '../material';

export type LearningEngine =
  | 'socratic'
  | 'feynman'
  | 'debugger'
  /** Comparar. */
  | 'contrast'
  /** Resolver ejercicios. */
  | 'practice'
  /** Examen oral. */
  | 'oral'
  /** De memoria y Completar: no usan a Nova. */
  | 'recall'
  | 'cloze'
  // Ya no se ofrecen: Defender postura, Conectar temas y Caso real. Las
  // sesiones que se hicieron con ellos se siguen abriendo.
  | 'devils_advocate'
  | 'bridge_builder'
  | 'roleplay'
  | 'test_alternativas'
  | 'test_desarrollo';

export type TestType = 'alternativas' | 'desarrollo' | 'verdadero_falso';

export interface TestQuestion {
  id: number;
  text: string;
  // For alternativas: ["A. ...", "B. ...", "C. ...", "D. ..."]
  // For verdadero_falso: ["A. Verdadero", "B. Falso"]
  options?: string[];
  correct_index?: number;      // 0-based index of correct option
  // For desarrollo:
  expected_concepts?: string[];
  // Shown after submission (all types):
  explanation?: string;
}

export interface TestAnswer {
  question_id: number;
  selected_index?: number;   // alternativas
  text_answer?: string;      // desarrollo
}

export interface TestQuestionResult {
  question_id: number;
  correct: boolean;
  score: number;             // 0-100
  feedback: string;
  correct_answer?: string;   // for alternativas: text of correct option
  user_answer?: string;      // la opción elegida o lo que se escribió
}

export interface TestResult {
  session_id: string;
  score: number;
  total_questions: number;
  correct_count: number;
  question_results: TestQuestionResult[];
  feedback: string;
}

export type SessionStatus = 'active' | 'completed' | 'abandoned';

export type ErrorType =
  | 'conceptual'
  | 'causal'
  | 'factual'
  | 'application'
  | 'omission';

export type LearningStyle =
  | 'visual'
  | 'auditory'
  | 'kinesthetic'
  | 'reading_writing';

/**
 * Configuración de sesión declarada por el usuario en /sessions/new.
 * Viaja al master system prompt para modular la actitud de Nova.
 */
export type SessionObjective =
  | 'comprender'
  | 'memorizar'
  | 'practicar'
  | 'preparar_prueba';

export type SessionIntensity = 'baja' | 'media' | 'alta';

// ── Supabase row shapes ──────────────────────────────────────

export interface SparkUserContext {
  id: string;
  user_id: string;
  career: string | null;
  user_role: string | null;
  active_projects: ActiveProject[];
  personal_goals: PersonalGoal[];
  learning_style: LearningStyle | null;
  custom_context: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActiveProject {
  name: string;
  type: string;
  deadline?: string;
}

export interface PersonalGoal {
  goal: string;
  category: string;
}

/** Un tema sin el texto de sus apuntes, que puede ser un capítulo entero. */
export interface TopicInfo {
  id: string;
  user_id: string;
  title: string;
  /** Tiene apuntes escritos en Spark. */
  has_notes: boolean;
  /** Dentro de una sesión, la parte de sus apuntes que se trabaja, si no caben enteros. */
  part?: NotesPart;
  source_note_ids: string[];
  tags: string[];
  category: string | null;
  is_archived: boolean;
  is_demo: boolean;
  kairos_subject_id: string | null;
  kairos_color: string | null;
  created_at: string;
  updated_at: string;
}

export interface SparkTopic extends TopicInfo {
  /** Sus apuntes. */
  summary: string | null;
}

export interface SparkMasteryState {
  id: string;
  user_id: string;
  topic_id: string;
  mastery_score: number;         // 0–100
  ease_factor: number;           // SM-2: min 1.30
  interval_days: number;
  repetitions: number;
  last_reviewed_at: string | null;
  next_review_at: string;
  total_errors: number;
  total_sessions: number;
  created_at: string;
  updated_at: string;
}

export interface SparkLearningSession {
  id: string;
  user_id: string;
  topic_ids: string[];
  /**
   * Subset de IDs de Kairos sessions con los que se entrena. Vacío = usa
   * todo el material disponible en los topics. Permite estudiar una
   * subpágina/apunte concreto sin abarcar la materia completa.
   */
  selected_note_ids: string[];
  engine: LearningEngine;
  status: SessionStatus;
  persona: string | null;
  scenario: string | null;
  /** Objetivo elegido por el usuario al crear la sesión (null = no declarado). */
  objective: SessionObjective | null;
  /** Intensidad elegida por el usuario al crear la sesión (null = no declarada). */
  intensity: SessionIntensity | null;
  score: number | null;
  feedback: string | null;
  errors_found: DebuggerError[];
  nearest_deadline: string | null;
  days_to_deadline: number | null;
  started_at: string;
  ended_at: string | null;
  created_at: string;
}

export interface SparkSessionTurn {
  id: string;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  payload: TurnPayload | null;
  turn_index: number;
  created_at: string;
}

export interface SparkErrorPattern {
  id: string;
  user_id: string;
  topic_id: string | null;
  error_type: ErrorType;
  description: string;
  example: string | null;
  frequency: number;
  last_seen_at: string;
  is_resolved: boolean;
  created_at: string;
  updated_at: string;
}

export interface SparkFlashcard {
  id: string;
  user_id: string;
  topic_id: string | null;
  session_id: string | null;
  front: string;
  back: string;
  hint: string | null;
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  last_reviewed_at: string | null;
  next_review_at: string;
  mastery_score: number;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

// ── JSON payloads (TurnPayload variants) ────────────────────
// Each engine produces a typed payload the UI can render
// without parsing free text.

export type TurnPayload =
  | FlashcardPayload
  | QuizPayload
  | DebuggerPayload
  | GraphNodePayload
  | ScorePayload
  | TestQuestionsPayload
  | TestResultPayload
  | DefendVolleyPayload
  | SocraticLayerPayload
  | BridgeProposalPayload
  | RoleplayScenePayload
  | FeynmanPayload
  | ContrastPayload
  | PracticePayload
  | OralPayload;

/**
 * Preguntas guiadas (socratic) — una "capa" del camino de profundidad.
 * Cada turno de Nova emite este payload con la pregunta de la capa
 * actual y, si corresponde, el grade de la respuesta anterior y las
 * brechas detectadas en la capa final (síntesis).
 */
export interface SocraticLayerPayload {
  type: 'socratic_layer';
  /** 1=Superficie · 2=Causalidad · 3=Límites · 4=Síntesis */
  layer: 1 | 2 | 3 | 4;
  /** Pregunta de esta capa, sola, sin contexto extra ni JSON. */
  question: string;
  /** Grade 0–100 de la respuesta anterior. null en la primera capa. */
  prior_answer_grade: number | null;
  /** Una línea sobre qué le faltó / qué resistió en la respuesta anterior. */
  prior_answer_note: string | null;
  /**
   * Solo en la capa 4 (Síntesis) — resumen de la regla mínima que el
   * usuario logró articular a través de las 4 capas.
   */
  closing_summary: string | null;
  /**
   * Solo en la capa 4 — brechas detectadas que el usuario debería
   * trabajar (cada una en una línea, máx 5).
   */
  gaps_detected: string[];
  /** El turno es una pista pedida por el usuario: la capa no avanza. */
  is_hint?: boolean;
}

/**
 * Conectar temas (bridge_builder) — una propuesta de conexión entre
 * dos conceptos con mecanismo y predicción comprobable. Cada turno
 * de Nova lanza UNA propuesta; el usuario la valida/matiza/refuta/extiende.
 */
export interface BridgeProposalPayload {
  type: 'bridge_proposal';
  /** Número de la propuesta. 0 = mapa inicial (sin conexión todavía). */
  proposal_index: number;
  /** Concepto fuente (típicamente del Tema A). null en el mapa inicial. */
  concept_a: string | null;
  /** Concepto destino (típicamente del Tema B). null en el mapa inicial. */
  concept_b: string | null;
  /** Mecanismo que conecta ambos conceptos. null en el mapa inicial. */
  mechanism: string | null;
  /**
   * Predicción / observación comprobable que valida la conexión.
   * Si la propuesta es correcta, esto debería poder verse en la realidad.
   */
  prediction: string | null;
  /**
   * Calidad de la propuesta anterior tras el veredicto del usuario:
   * 'superficial' | 'sólida' | 'profunda' | 'forzada' | null
   * (null en la primera propuesta porque aún no hay veredicto previo).
   */
  prior_quality:
    | 'superficial'
    | 'sólida'
    | 'profunda'
    | 'forzada'
    | null;
}

/**
 * Caso real (roleplay) — una "escena" del caso. Cada turno de Nova
 * emite el contexto en personaje + datos relevantes + presión de
 * decisión + (si aplica) la consecuencia de la jugada anterior.
 */
export interface RoleplayScenePayload {
  type: 'roleplay_scene';
  /** Acto del caso: 1=Apertura · 2=Tensión · 3=Decisión · 4=Debrief */
  act: 1 | 2 | 3 | 4;
  /** Solo en sesiones anteriores: ahora la escena es el texto del turno. */
  scene_text?: string;
  /**
   * Datos relevantes que el usuario tiene a mano para decidir.
   * Cada uno como un chip/dato. Ej: "El cliente firmó hace 2 semanas".
   * En el debrief (act=4), se vacía o se llena con un análisis estructurado.
   */
  available_data: string[];
  /**
   * Consecuencia de la jugada anterior del usuario (cómo reaccionó el
   * personaje). null en la apertura. En el debrief, contiene el veredicto.
   */
  prior_move_consequence: string | null;
  /**
   * Pregunta o tensión específica que abre la decisión. Vacío en debrief.
   */
  decision_pressure: string | null;
  /**
   * Explicit debrief flag. The UI used to detect debrief via a regex on
   * the prose ("saliendo de personaje" / "debrief") which broke whenever
   * Nova phrased the close differently. Optional for back-compat with
   * sessions persisted before this field existed.
   */
  is_debrief?: boolean;
}

/**
 * Método Feynman (feynman) — explicación sencilla de un concepto.
 * Cada turno de Nova emite este payload indicando la ronda, la réplica
 * del niño, la jerga técnica detectada y el nivel de claridad.
 */
export interface FeynmanPayload {
  type: 'feynman';
  /** Ronda: 1=Apertura · 2=Réplica 1 · 3=Réplica 2 · 4=Síntesis/Cierre */
  round: number;
  /** Pregunta o réplica en personaje del niño de 10 años. null en el cierre. */
  child_question: string | null;
  /** Palabras técnicas o jerga detectada en la explicación del usuario. */
  jargon_detected: string[];
  /** Puntuación de simplicidad / claridad calificada por Nova: 0–100. */
  simplicity_score: number | null;
}

/**
 * Comparar (contrast) — dos ideas que se confunden y casos para decidir de
 * cuál es cada uno. Llega completo en el primer turno: decidir no gasta
 * respuestas de Nova.
 */
export interface ContrastPayload {
  type: 'contrast';
  concept_a: string;
  concept_b: string;
  cases: ContrastCase[];
  /** Lo que las separa, en una oración. Se muestra al final. */
  difference: string;
}

export interface ContrastCase {
  text: string;
  answer: 'a' | 'b';
  /** El detalle del caso que lo delata. */
  why: string;
}

/**
 * Resolver ejercicios (practice) — un ejercicio por turno, con cada vez menos
 * ayuda. La corrección del anterior es el texto del turno.
 */
export interface PracticePayload {
  type: 'practice';
  /** 1 = con ejemplo · 2 = con menos ayuda · 3 = por su cuenta · 4 = cierre */
  round: number;
  /** Uno parecido, ya resuelto. Solo en la ronda 1. */
  example?: {
    problem: string;
    steps: { step: string; why?: string | null }[];
    answer?: string | null;
  } | null;
  /** El enunciado; null en el cierre. */
  exercise: string | null;
  /** Los pasos que ya vienen hechos. */
  given_steps?: string[];
  /** Una ayuda para cuando se trabe: se muestra si la pide. */
  hint?: string | null;
  /** Nota 0–100 de la respuesta anterior; null en la ronda 1. */
  prior_grade: number | null;
  /** Cómo se resolvía el ejercicio anterior, paso a paso. */
  prior_solution?: string[];
}

/**
 * Examen oral (oral) — una pregunta de examen por turno, cada una de otra
 * parte del material. La corrección de la anterior es el texto del turno.
 */
export interface OralPayload {
  type: 'oral';
  /** 1 a 4, las preguntas; 5, el cierre. */
  number: number;
  /** null en el cierre. */
  question: string | null;
  /** Nota 0–100 de la respuesta anterior; null en la primera. */
  prior_grade: number | null;
  /** Lo que se esperaba oír en la respuesta anterior. */
  prior_expected?: string[];
}

/**
 * Devils-advocate ataque por ronda. Cada turn de Nova durante un
 * duelo de "Defender postura" emite este payload para que la UI
 * pueda renderizar una tarjeta de ataque estructurada (en vez de
 * markdown libre) y registrar la solidez real por ronda.
 */
export interface DefendVolleyPayload {
  type: 'defend_volley';
  /** Número de la ronda. 0 = recolección de postura, 1+ = embates. */
  round: number;
  /** Etiqueta corta del flanco atacado: "premisa central", "consecuencia", "evidencia"... */
  attack_label: string;
  /** Solo en sesiones anteriores: ahora la objeción es el texto del turno. */
  objection?: string;
  /** Pregunta puntual al final del ataque que el usuario debe responder. */
  closing_question: string;
  /**
   * Solidez de la última defensa del usuario, medida por Nova: 0–100.
   * En la ronda 0 (apertura) puede ser null porque aún no defendió nada.
   */
  solidity_score: number | null;
  /** Una línea de feedback sobre la defensa anterior (qué resistió, qué cedió). */
  prior_defense_note: string | null;
  /** Solo en el cierre: el balance del debate en una oración. */
  verdict?: string | null;
  /** Cierre del debate: ya no se espera otra defensa. */
  is_verdict?: boolean;
}

export interface TestQuestionsPayload {
  type: 'test_questions';
  test_type: TestType;
  questions: TestQuestion[];
}

export interface TestResultPayload {
  type: 'test_result';
  score: number;
  question_results: TestQuestionResult[];
  feedback: string;
  /** Igual que en ScorePayload. */
  errors?: DetectedError[];
  mastery?: MasteryChange[];
}

export interface FlashcardPayload {
  type: 'flashcard';
  cards: { front: string; back: string; hint?: string }[];
}

export interface QuizPayload {
  type: 'quiz';
  question: string;
  expected_concepts: string[];       // used for auto-grading open answers
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface DebuggerPayload {
  type: 'debugger';
  text_with_errors: string;
  errors: DebuggerError[];           // revealed only after user attempts
}

export interface DebuggerError {
  id: number;
  position_hint: string;             // approximate sentence/paragraph
  correct_version: string;
  explanation: string;
  /**
   * Zero-based index of the sentence containing the planted error in
   * `text_with_errors` split by sentence delimiters (./?/!). Optional
   * for back-compat with old sessions that only carry `position_hint`.
   * When present, the UI uses this as the ground truth for matching;
   * the fuzzy `position_hint` matching is only the fallback.
   */
  sentence_index?: number;
}

export interface GraphNodePayload {
  type: 'graph_node';
  nodes: { label: string; category: string }[];
  edges: { source: string; target: string; relationship: string }[];
  /** Calidad de la última conexión evaluada (ver BridgeProposalPayload). */
  prior_quality?: BridgeProposalPayload['prior_quality'];
}

export interface ScorePayload {
  type: 'score';
  score: number;
  breakdown: { criterion: string; value: number }[];
  feedback: string;
  /** Lo que dejó esta sesión. Las anteriores a dic-2026 no lo traen. */
  errors?: DetectedError[];
  mastery?: MasteryChange[];
  /** Solo en De memoria y Completar: las ideas de los apuntes y si salieron. */
  ideas?: { text: string; remembered: boolean }[];
}

/** Cómo movió una sesión el dominio de un tema. */
export interface MasteryChange {
  topic_id: string;
  /** null = era la primera vez que lo entrenaba. */
  before: number | null;
  after: number;
}

/** Un hueco detectado en una sesión o prueba, listo para guardarse. */
export interface DetectedError {
  type: ErrorType;
  description: string;
  example: string | null;
  /** Título del tema al que pertenece (null = el primero de la sesión). */
  topic: string | null;
}

/** Una tarjeta de repaso nacida de una sesión o prueba. */
export interface DetectedCard {
  front: string;
  back: string;
  hint: string | null;
  topic: string | null;
}

/** Todo lo que deja la evaluación final de una sesión. */
export interface SessionEvaluation {
  score: ScorePayload;
  errors: DetectedError[];
  cards: DetectedCard[];
  /** Números (1-based) de los errores persistentes que el usuario ya superó. */
  overcome: number[];
}

// ── SM-2 input/output ────────────────────────────────────────
export interface SM2Input {
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  quality: number;                   // 0–5: user performance rating
}

export interface SM2Output {
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  next_review_at: Date;
}

// ── Engine request shapes ────────────────────────────────────
export interface CreateSessionRequest {
  topic_ids: string[];
  engine: LearningEngine;
  /**
   * Subset opcional de Kairos session IDs. Si se pasa vacío o no se
   * pasa, la sesión usa todo el material del topic.
   */
  selected_note_ids?: string[];
  /** Objetivo del usuario para esta sesión (modula a Nova). */
  objective?: SessionObjective;
  /** Intensidad para esta sesión (modula la presión). */
  intensity?: SessionIntensity;
}

// ── Material specificity (Kairos sessions inside a topic) ────
/**
 * A unit of study material that lives inside a Spark topic. Maps 1:1
 * to a Kairos session — what the user calls an "apunte" or "subpágina".
 * The picker on /sessions/new shows these so the user can scope the
 * session to a precise apunte instead of the whole subject.
 */
export interface TopicMaterial {
  id: string;                  // Kairos session id
  title: string;
  date: string | null;
  parent_id: string | null;    // null = top-level apunte; otherwise a subapunte
  word_count: number;          // 0 = apunte sin nada escrito
  has_children: boolean;       // tells the UI whether to show a "incluir subpáginas" hint
}

export interface SendMessageRequest {
  session_id?: string;
  content?: string;
  /** Pide la respuesta que falta (la primera, o la del último mensaje) sin guardar nada. */
  retry?: boolean;
  /** Cuántos turnos conoce la pantalla. Si hay más guardados, quedó atrasada. */
  known?: number;
}

export interface EngineContext {
  user: SparkUserContext;
  topics: SparkTopic[];
  mastery: SparkMasteryState[];
  error_patterns: SparkErrorPattern[];
  days_to_deadline: number | null;
  prior_turns: SparkSessionTurn[];
  /** Configuración declarada por el usuario al crear la sesión. */
  objective?: SessionObjective | null;
  intensity?: SessionIntensity | null;
  /** Solo en Caso real: con quién y en qué situación se entrena. */
  persona?: string | null;
  scenario?: string | null;
}
