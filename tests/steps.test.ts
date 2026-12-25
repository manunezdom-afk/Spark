import { describe, expect, it } from "vitest";

import { HINT_MESSAGE } from "@/modules/spark/conversation";
import { currentStep, expectsPayload, fitToStep, needsRepair, stepNote } from "@/modules/spark/steps";
import type {
  ContrastPayload,
  DebuggerPayload,
  DefendVolleyPayload,
  FeynmanPayload,
  LearningEngine,
  OralPayload,
  PracticePayload,
  SocraticLayerPayload,
  SparkSessionTurn,
  TurnPayload,
} from "@/modules/spark/types";
import { validatePayloadForEngine } from "@/modules/spark/types/payload-guards";
import { turns } from "./helpers";

const layer = (over: Partial<SocraticLayerPayload>): SocraticLayerPayload => ({
  type: "socratic_layer",
  layer: 1,
  question: "¿Por qué va antes la fase luminosa?",
  prior_answer_grade: null,
  prior_answer_note: null,
  closing_summary: null,
  gaps_detected: [],
  ...over,
});

/** Una sesión con `answers` respuestas, lista para el turno siguiente de Nova. */
function after(answers: number, payload: TurnPayload | null = null): SparkSessionTurn[] {
  return turns(
    ...Array.from({ length: answers }, () => [
      ["assistant", "Pregunta", payload ?? undefined] as ["assistant", string, TurnPayload?],
      ["user", "Respuesta"] as ["user", string],
    ]).flat(),
  );
}

const fit = (engine: LearningEngine, payload: TurnPayload, history: SparkSessionTurn[]) =>
  fitToStep(payload, currentStep(engine, history), history);

describe("qué paso toca", () => {
  it.each([
    ["socratic", 4],
    ["feynman", 3],
    ["contrast", 1],
    ["practice", 3],
    ["oral", 4],
    ["debugger", 1],
    ["devils_advocate", 3],
    ["bridge_builder", 4],
    ["roleplay", 3],
  ] as const)("%s cierra después de %i respuestas, ni antes ni nunca", (engine, answers) => {
    expect(currentStep(engine, after(answers - 1)).closing).toBe(false);
    expect(currentStep(engine, after(answers))).toMatchObject({ number: answers + 1, closing: true });
    // Una sesión antigua pudo pasarse de turnos: también cierra.
    expect(currentStep(engine, after(answers + 3))).toMatchObject({ number: answers + 1, closing: true });
  });

  it("una pista no gasta el paso", () => {
    const asked = turns(["assistant", "¿Por qué?"], ["user", HINT_MESSAGE]);
    expect(currentStep("socratic", asked)).toEqual({ number: 1, closing: false, hint: true });
    const answered = turns(["assistant", "¿Por qué?"], ["user", HINT_MESSAGE], ["assistant", "Mira la luz"], ["user", "Por el ATP"]);
    expect(currentStep("socratic", answered)).toEqual({ number: 2, closing: false, hint: false });
  });

  it("el arranque que guardaban las sesiones antiguas no es una respuesta", () => {
    const old = turns(["user", "[Inicio] Comienza la sesión."], ["assistant", "¿Por qué?"], ["user", "Por la luz"]);
    expect(currentStep("socratic", old).number).toBe(2);
  });

  it("la indicación dice el turno y qué hacer", () => {
    expect(stepNote("socratic", currentStep("socratic", after(1)))).toMatch(/^<turno>2 de 5\. Capa 2.*<\/turno>$/);
    const hint = turns(["assistant", "¿Por qué?"], ["user", HINT_MESSAGE]);
    expect(stepNote("socratic", currentStep("socratic", hint))).toContain("pista");
  });

  it("solo la corrección de Cazar errores y de Comparar va sin bloque", () => {
    for (const engine of ["debugger", "contrast"] as const) {
      expect(expectsPayload(engine, currentStep(engine, []))).toBe(true);
      expect(expectsPayload(engine, currentStep(engine, after(1)))).toBe(false);
    }
    expect(expectsPayload("socratic", currentStep("socratic", after(4)))).toBe(true);
    expect(expectsPayload("practice", currentStep("practice", after(3)))).toBe(true);
    expect(expectsPayload("oral", currentStep("oral", after(4)))).toBe(true);
  });

  it("De memoria y Completar no tienen turnos de Nova", () => {
    expect(expectsPayload("recall", currentStep("recall", []))).toBe(false);
    expect(expectsPayload("cloze", currentStep("cloze", []))).toBe(false);
  });
});

describe("el bloque queda en el paso que toca", () => {
  it("la capa avanza aunque Nova diga que sigue en la primera", () => {
    const next = layer({ layer: 1, question: "¿Qué pasa a oscuras?" });
    expect(fit("socratic", next, after(1, layer({})))).toMatchObject({ layer: 2, question: "¿Qué pasa a oscuras?" });
  });

  it("no acepta repetir una pregunta ni cerrar sin la regla", () => {
    expect(fit("socratic", layer({ layer: 2 }), after(1, layer({})))).toBeNull();
    expect(fit("socratic", layer({ question: "¿Y cuál es la regla?" }), after(4))).toBeNull();
    expect(fit("socratic", layer({ question: "Cierre", closing_summary: "Sin luz no hay azúcar" }), after(1))).toBeNull();
    expect(fit("socratic", layer({ question: "Listo", closing_summary: "Sin luz no hay azúcar" }), after(4))).toMatchObject({
      question: "Cierre",
      closing_summary: "Sin luz no hay azúcar",
    });
  });

  it("una pista conserva la pregunta abierta", () => {
    const open = layer({ layer: 2, question: "¿Qué pasa a oscuras?" });
    const history = turns(["assistant", "", open], ["user", HINT_MESSAGE]);
    expect(fit("socratic", layer({ layer: 3, question: "¿Y de noche?" }), history)).toMatchObject({
      layer: 2,
      question: "¿Qué pasa a oscuras?",
      is_hint: true,
    });
  });

  it("Defender postura ataca en la ronda 1 y termina en el veredicto", () => {
    const volley: DefendVolleyPayload = {
      type: "defend_volley", round: 0, attack_label: "Evidencia", closing_question: "¿Y entonces?",
      solidity_score: 60, prior_defense_note: null, is_verdict: false,
    };
    expect(fit("devils_advocate", volley, after(1))).toMatchObject({ round: 1 });
    expect(fit("devils_advocate", volley, after(3))).toBeNull();
    expect(fit("devils_advocate", { ...volley, is_verdict: true }, after(3))).toMatchObject({ round: 3 });
  });

  it("Conectar temas exige los dos conceptos y cierra con el mapa", () => {
    const proposal: TurnPayload = {
      type: "bridge_proposal", proposal_index: 0, concept_a: "Precio", concept_b: "Luz", mechanism: "Manda lo escaso",
      prediction: null, prior_quality: null,
    };
    expect(fit("bridge_builder", proposal, after(2))).toMatchObject({ proposal_index: 2 });
    expect(fit("bridge_builder", { ...proposal, concept_b: null }, after(2))).toBeNull();
    expect(fit("bridge_builder", proposal, after(4))).toBeNull();
    expect(fit("bridge_builder", { type: "graph_node", nodes: [], edges: [] }, after(4))).not.toBeNull();
  });

  it("Feynman cierra con lo que entendió el niño, sin otra pregunta", () => {
    const child: FeynmanPayload = {
      type: "feynman", round: 1, child_question: "¿Y de noche?", jargon_detected: [], simplicity_score: 81,
    };
    expect(fit("feynman", child, after(1))).toMatchObject({ round: 2, child_question: "¿Y de noche?" });
    expect(fit("feynman", { ...child, child_question: null }, after(1))).toBeNull();
    expect(fit("feynman", child, after(3))).toMatchObject({ round: 4, child_question: null });
  });
});

describe("Comparar", () => {
  const side = (answer: "a" | "b", n: number) => ({ text: `Un caso número ${n}`, answer, why: "Por esto." });
  const contrast: ContrastPayload = {
    type: "contrast", concept_a: "Dolo", concept_b: "Culpa", difference: "La intención.",
    cases: [side("a", 1), side("b", 2), side("a", 3), side("b", 4)],
  };

  it("los casos van solo en el primer turno, y tienen que alcanzar", () => {
    expect(fit("contrast", contrast, [])).not.toBeNull();
    expect(fit("contrast", { ...contrast, cases: contrast.cases.slice(0, 2) }, [])).toBeNull();
    expect(fit("contrast", contrast, after(1, contrast))).toBeNull();
    expect(needsRepair("contrast", currentStep("contrast", []), null)).toBe(true);
  });
});

describe("Resolver ejercicios", () => {
  const practice = (over: Partial<PracticePayload> = {}): PracticePayload => ({
    type: "practice", round: 1, exercise: "Un tren recorre 240 km en 3 horas. ¿A qué velocidad va?",
    example: { problem: "Un auto…", steps: [{ step: "v = d / t" }] }, given_steps: ["Anota los datos"],
    hint: "Mira las unidades", prior_grade: null, ...over,
  });
  const next = practice({ exercise: "¿Cuánto recorre en 40 minutos?", prior_grade: 80 });

  it("la ayuda baja: el ejemplo va primero y al final no hay pasos hechos", () => {
    expect(fit("practice", practice(), [])).toMatchObject({ round: 1, given_steps: ["Anota los datos"] });
    expect(fit("practice", practice(), [])).toHaveProperty("example.problem");
    expect(fit("practice", next, after(1, practice()))).toMatchObject({ round: 2, example: null, given_steps: ["Anota los datos"] });
    expect(fit("practice", next, after(2, practice()))).toMatchObject({ round: 3, example: null, given_steps: [] });
  });

  it("no acepta un ejercicio vacío ni repetido, y el cierre no trae otro", () => {
    expect(fit("practice", practice({ exercise: "  " }), [])).toBeNull();
    expect(fit("practice", practice(), after(1, practice()))).toBeNull();
    expect(fit("practice", next, after(3, practice()))).toMatchObject({ round: 4, exercise: null, hint: null, prior_grade: 80 });
  });
});

describe("Examen oral", () => {
  const oral = (question: string | null): OralPayload => ({ type: "oral", number: 1, question, prior_grade: null });

  it("cada pregunta es nueva y el cierre no pregunta", () => {
    expect(fit("oral", oral("¿Por qué se alinean?"), after(1, oral("¿Qué fases hay?")))).toMatchObject({ number: 2 });
    expect(fit("oral", oral("¿Qué fases hay?"), after(1, oral("¿Qué fases hay?")))).toBeNull();
    expect(fit("oral", oral(null), after(1))).toBeNull();
    expect(fit("oral", oral("¿Una más?"), after(4))).toMatchObject({ number: 5, question: null });
  });
});

describe("lo que llega de Nova se limpia", () => {
  it("una lista rota no llega a la pantalla", () => {
    const messy = {
      type: "practice", round: 1, exercise: "Calcula.", prior_grade: null, given_steps: [" Anota ", 3, ""],
      hint: 7, prior_solution: "v = d / t", example: { problem: "Uno", steps: [{ step: " Suma " }, "Resta", { why: "x" }] },
    };
    expect(validatePayloadForEngine("practice", messy)).toMatchObject({
      given_steps: ["Anota"], hint: null, prior_solution: [], example: { problem: "Uno", steps: [{ step: "Suma", why: null }], answer: null },
    });
    expect(validatePayloadForEngine("practice", { ...messy, example: { problem: "Uno", steps: [] } })).toMatchObject({ example: null });
    expect(validatePayloadForEngine("oral", { type: "oral", number: 2, question: "¿?", prior_grade: 40, prior_expected: [null, "Las fases"] }))
      .toMatchObject({ prior_expected: ["Las fases"] });
  });

  it("un bloque de otro método no vale", () => {
    expect(validatePayloadForEngine("oral", { type: "practice", round: 1, exercise: "x", prior_grade: null })).toBeNull();
    expect(validatePayloadForEngine("contrast", { type: "contrast", concept_a: "A", concept_b: "B", difference: "", cases: [{ text: "x", answer: "c", why: "" }] })).toBeNull();
  });
});

describe("Cazar errores", () => {
  // Tal como respondió la IA real: el tercer «error» es una frase correcta.
  const hunt: DebuggerPayload = {
    type: "debugger",
    text_with_errors:
      "La fotosíntesis ocurre en los cloroplastos. En la fase luminosa, que ocurre en el estroma del cloroplasto, la clorofila absorbe luz. En el ciclo de Calvin, que tiene lugar en los tilacoides, el CO2 se fija. La enzima clave de este proceso es la RuBisCO, que cataliza la unión del CO2 con la RuBP.",
    errors: [
      { id: 1, position_hint: "que ocurre en el estroma del cloroplasto", correct_version: "La fase luminosa ocurre en los tilacoides.", explanation: "El estroma es el lugar del ciclo de Calvin." },
      { id: 2, position_hint: "que tiene lugar en los tilacoides", correct_version: "El ciclo de Calvin ocurre en el estroma.", explanation: "Está invertido con el anterior." },
      { id: 3, position_hint: "cataliza la unión del CO2 con la RuBP", correct_version: "La enzima clave de este proceso es la RuBisCO, que cataliza la unión del CO2 con la RuBP.", explanation: "Este enunciado es en realidad correcto." },
    ],
  };

  it("descarta el error que no lo es y lo vuelve a pedir", () => {
    const kept = fit("debugger", hunt, []) as DebuggerPayload;
    expect(kept.errors.map((e) => e.id)).toEqual([1, 2]);
    expect(needsRepair("debugger", currentStep("debugger", []), kept)).toBe(true);
  });

  it("con los tres errores bien puestos no pide nada más", () => {
    const errors = [
      ...hunt.errors.slice(0, 2),
      { id: 3, position_hint: "ocurre en los cloroplastos", correct_version: "Ocurre en las mitocondrias.", explanation: "Dato inventado para la prueba." },
    ];
    const kept = fit("debugger", { ...hunt, errors }, []);
    expect(needsRepair("debugger", currentStep("debugger", []), kept)).toBe(false);
  });

  it("sin ningún error que marcar, el bloque no sirve", () => {
    expect(fit("debugger", { ...hunt, errors: hunt.errors.slice(2) }, [])).toBeNull();
  });

  it("el veredicto no pide bloque", () => {
    expect(needsRepair("debugger", currentStep("debugger", after(1)), null)).toBe(false);
  });
});
