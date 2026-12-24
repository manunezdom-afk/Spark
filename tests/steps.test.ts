import { describe, expect, it } from "vitest";

import { HINT_MESSAGE } from "@/modules/spark/conversation";
import { currentStep, expectsPayload, fitToStep, needsRepair, stepNote } from "@/modules/spark/steps";
import type {
  DebuggerPayload,
  DefendVolleyPayload,
  FeynmanPayload,
  LearningEngine,
  SocraticLayerPayload,
  SparkSessionTurn,
  TurnPayload,
} from "@/modules/spark/types";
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
    ["debugger", 1],
    ["devils_advocate", 3],
    ["bridge_builder", 4],
    ["roleplay", 3],
    ["feynman", 3],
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

  it("solo el veredicto de Cazar errores va sin bloque", () => {
    expect(expectsPayload("debugger", currentStep("debugger", []))).toBe(true);
    expect(expectsPayload("debugger", currentStep("debugger", after(1)))).toBe(false);
    expect(expectsPayload("socratic", currentStep("socratic", after(4)))).toBe(true);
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
      type: "defend_volley", round: 0, attack_label: "Evidencia", objection: "Hay plantas CAM", closing_question: "¿Y entonces?",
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
      type: "feynman", round: 4, child_question: null, jargon_detected: [], simplicity_score: 81,
      child_reaction: "¡Ya casi!", child_summary: "La hoja es una cocina",
    };
    expect(fit("feynman", child, after(3))).toMatchObject({ round: 4, child_summary: "La hoja es una cocina" });
    expect(fit("feynman", child, after(1))).toBeNull();
    expect(fit("feynman", { ...child, child_question: "¿Y de noche?" }, after(1))).toMatchObject({ round: 2, child_summary: null });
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
