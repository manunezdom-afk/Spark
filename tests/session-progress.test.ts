import { describe, expect, it } from "vitest";
import { HINT_MESSAGE } from "@/modules/spark/conversation";
import {
  averageGrade,
  messageBody,
  messageTag,
  readBridges,
  readCase,
  readContrast,
  readDuel,
  readFeynman,
  readHunt,
  readOral,
  readPractice,
  readSocratic,
  withoutLastQuestion,
  withoutQuestions,
} from "@/modules/spark/progress";
import type {
  BridgeProposalPayload,
  ContrastPayload,
  DefendVolleyPayload,
  FeynmanPayload,
  OralPayload,
  PracticePayload,
  RoleplayScenePayload,
  SocraticLayerPayload,
} from "@/modules/spark/types";
import { turns } from "./helpers";

const layer = (over: Partial<SocraticLayerPayload>): SocraticLayerPayload => ({
  type: "socratic_layer",
  layer: 1,
  question: "¿Por qué?",
  prior_answer_grade: null,
  prior_answer_note: null,
  closing_summary: null,
  gaps_detected: [],
  ...over,
});

describe("Preguntas guiadas", () => {
  const q1 = layer({ question: "¿Por qué compra?" });
  const q2 = layer({ layer: 2, question: "¿Qué lo causa?", prior_answer_grade: 48, prior_answer_note: "Falta la causa" });

  it("pone la nota en la respuesta anterior, no en la pregunta nueva", () => {
    const p = readSocratic(turns(["assistant", "Hola", q1], ["user", "Por estatus"], ["assistant", "Sigamos", q2]));
    expect(p.steps).toEqual([
      { layer: 1, question: "¿Por qué compra?", answer: "Por estatus", grade: 48, note: "Falta la causa" },
    ]);
    expect(p.open).toMatchObject({ layer: 2, question: "¿Qué lo causa?", grade: null });
  });

  it("una pista no cuenta como respuesta ni avanza de capa", () => {
    const p = readSocratic(
      turns(
        ["assistant", "Hola", q1],
        ["user", HINT_MESSAGE],
        ["assistant", "Mira quién observa la compra", layer({ ...q1, is_hint: true })],
      ),
    );
    expect(p.steps).toHaveLength(0);
    expect(p.open).toMatchObject({ layer: 1, question: "¿Por qué compra?", hint: "Mira quién observa la compra" });
  });

  it("tras responder no queda pregunta abierta hasta que Nova contesta", () => {
    const p = readSocratic(turns(["assistant", "Hola", q1], ["user", "Por estatus"]));
    expect(p.open).toBeNull();
    expect(p.closing).toBeNull();
  });

  it("reconoce el cierre y califica la última respuesta", () => {
    const p = readSocratic(
      turns(
        ["assistant", "", layer({ layer: 4, question: "¿Cuál es la regla?" })],
        ["user", "Pagamos por señales"],
        ["assistant", "Bien", layer({ layer: 4, question: "Cierre", prior_answer_grade: 80, closing_summary: "La regla", gaps_detected: ["Riesgo"] })],
      ),
    );
    expect(p.open).toBeNull();
    expect(p.closing).toEqual({ text: "Bien", summary: "La regla", gaps: ["Riesgo"] });
    expect(p.steps[0].grade).toBe(80);
  });

  it("no repite la pregunta en la entrada, aunque Nova la escriba distinta", () => {
    const p = readSocratic(
      turns(["assistant", "Vas bien.\n\nEntonces, si se detiene, ¿qué le pasa a la planta? ¿Por qué?", layer({ question: "¿Qué le pasa a la planta si se detiene?" })]),
    );
    expect(p.open?.intro).toBe("Vas bien.");
  });

  it("tras la última capa cierra, aunque llegue sin bloque", () => {
    const answered = [1, 2, 3, 4].flatMap((n) => [
      ["assistant", "", layer({ layer: n as 1 | 2 | 3 | 4, question: `¿Pregunta ${n}?` })] as ["assistant", string, SocraticLayerPayload],
      ["user", "Respuesta"] as ["user", string],
    ]);
    const p = readSocratic(turns(...answered, ["assistant", "Tu regla se sostiene."]));
    expect(p.open).toBeNull();
    expect(p.closing).toEqual({ text: "Tu regla se sostiene.", summary: null, gaps: [] });
  });

  it("sin bloque estructurado usa el texto como pregunta", () => {
    const p = readSocratic(turns(["assistant", "¿Qué pasaría si no hay marca?"]));
    expect(p.open?.question).toBe("¿Qué pasaría si no hay marca?");
  });
});

describe("Comparar", () => {
  const cases: ContrastPayload = { type: "contrast", concept_a: "A", concept_b: "B", cases: [], difference: "Esto." };

  it("va de los casos a la corrección", () => {
    const all = turns(["assistant", "Mira", cases], ["user", "Lo que decidí:"], ["assistant", "Bien visto."]);
    expect(readContrast(all.slice(0, 1))).toEqual({ briefing: cases, report: null, verdict: null });
    expect(readContrast(all)).toEqual({ briefing: cases, report: "Lo que decidí:", verdict: "Bien visto." });
  });
});

describe("Resolver ejercicios y Examen oral", () => {
  const exercise = (n: number, prior_grade: number | null = null): PracticePayload => ({
    type: "practice", round: n, exercise: n < 4 ? `Ejercicio ${n}` : null, prior_grade, prior_solution: [`Solución ${n - 1}`],
  });
  const full = turns(
    ["assistant", "Partamos", exercise(1)], ["user", "Respuesta 1"],
    ["assistant", "Corrección 1", exercise(2, 84)], ["user", "Respuesta 2"],
    ["assistant", "Corrección 2", exercise(3, 58)], ["user", "Respuesta 3"],
    ["assistant", "Balance", exercise(4, 91)],
  );

  it("la corrección y la nota van con la respuesta anterior", () => {
    const p = readPractice(full.slice(0, 3));
    expect(p.past).toHaveLength(1);
    expect(p.past[0]).toMatchObject({ number: 1, answer: "Respuesta 1", asked: { exercise: "Ejercicio 1" } });
    expect(p.past[0].review).toMatchObject({ text: "Corrección 1", payload: { prior_grade: 84, prior_solution: ["Solución 1"] } });
    expect(p.open).toMatchObject({ number: 2, asked: { exercise: "Ejercicio 2" } });
  });

  it("mientras Nova corrige no hay nada abierto, y todavía no termina", () => {
    const p = readPractice(full.slice(0, 6));
    expect(p).toMatchObject({ open: null, closed: false });
    expect(p.past.at(-1)).toMatchObject({ number: 3, review: null });
  });

  it("cierra con la última corrección", () => {
    const p = readPractice(full);
    expect(p).toMatchObject({ open: null, closed: true });
    expect(p.past.map((r) => r.review?.payload?.prior_grade)).toEqual([84, 58, 91]);
  });

  it("si un turno llega sin bloque, la sesión sigue con su texto", () => {
    const question = (n: number): OralPayload => ({ type: "oral", number: n, question: `¿Pregunta ${n}?`, prior_grade: null });
    const p = readOral(turns(["assistant", "Empecemos", question(1)], ["user", "Respuesta"], ["assistant", "Bien. ¿Y la segunda?"]));
    expect(p.past[0].review).toEqual({ text: "Bien. ¿Y la segunda?", payload: null });
    expect(p.open).toMatchObject({ number: 2, asked: null, text: "Bien. ¿Y la segunda?" });
  });
});

describe("Defender postura", () => {
  const volley = (over: Partial<DefendVolleyPayload>): DefendVolleyPayload => ({
    type: "defend_volley",
    round: 0,
    attack_label: "Apertura",
    closing_question: "¿Cuál es?",
    solidity_score: null,
    prior_defense_note: null,
    ...over,
  });
  const full = turns(
    ["assistant", "", volley({})],
    ["user", "Mi postura: el consumidor decide con la razón."],
    ["assistant", "", volley({ round: 1, solidity_score: 55, prior_defense_note: "Clara" })],
    ["user", "[Defender] Sostengo.\n\nLa marca es información."],
    ["assistant", "", volley({ round: 2, solidity_score: 68, prior_defense_note: "Buen matiz" })],
    ["user", "[Conceder] Concedo.\n\nA veces falla."],
    ["assistant", "**Balance**", volley({ round: 3, solidity_score: 72, prior_defense_note: "Honesto", is_verdict: true })],
  );

  it("avanza de objeción en objeción (antes se quedaba en la postura)", () => {
    expect(readDuel(full.slice(0, 3)).open?.round).toBe(1);
    expect(readDuel(full.slice(0, 5)).open?.round).toBe(2);
  });

  it("cada ronda guarda la nota de SU respuesta", () => {
    expect(readDuel(full).rounds.map((r) => [r.round, r.score, r.note])).toEqual([
      [0, 55, "Clara"],
      [1, 68, "Buen matiz"],
      [2, 72, "Honesto"],
    ]);
  });

  it("muestra lo que escribió Nova, sin repetir la pregunta final", () => {
    const said = "Las plantas CAM fijan el CO2 de noche. ¿Y entonces? Corren el ciclo de día.\n\n¿Cómo lo explicas?";
    const p = readDuel(turns(["assistant", said, volley({ round: 1, closing_question: "¿Cómo lo explicas tú?" })]));
    expect(p.open?.text).toBe("Las plantas CAM fijan el CO2 de noche. ¿Y entonces? Corren el ciclo de día.");
  });

  it("lee las sesiones anteriores, que guardaban la objeción en el bloque", () => {
    expect(readDuel(turns(["assistant", "", volley({ round: 1, objection: "Hay excepciones" })])).open?.text).toBe("Hay excepciones");
  });

  it("termina en el veredicto, sin pedir otra respuesta", () => {
    const p = readDuel(full);
    expect(p.open).toBeNull();
    expect(p.verdict?.text).toBe("**Balance**");
  });
});

describe("Conectar temas", () => {
  const bridge = (over: Partial<BridgeProposalPayload>): BridgeProposalPayload => ({
    type: "bridge_proposal",
    proposal_index: 0,
    concept_a: null,
    concept_b: null,
    mechanism: null,
    prediction: null,
    prior_quality: null,
    ...over,
  });
  const p1 = bridge({ proposal_index: 1, concept_a: "A", concept_b: "B", mechanism: "m1" });
  const p2 = bridge({ proposal_index: 2, concept_a: "C", concept_b: "D", mechanism: "m2", prior_quality: "sólida" });

  it("numera las conexiones y califica la anterior", () => {
    const p = readBridges(
      turns(["assistant", "Mapa", bridge({})], ["user", "Empecemos"], ["assistant", "", p1], ["user", "[Validar] Sí"], ["assistant", "", p2]),
    );
    expect(p.opening).toEqual({ text: "Mapa", answered: true });
    expect(p.bridges).toMatchObject([{ index: 1, quality: "sólida" }]);
    expect(p.open?.index).toBe(2);
  });

  it("el mapa final cierra la sesión en vez de abrir otra propuesta", () => {
    const p = readBridges(
      turns(["assistant", "Mapa", bridge({})], ["user", "Empecemos"], ["assistant", "", p1], ["user", "[Refutar] No"], [
        "assistant",
        "Sobrevivió una",
        { type: "graph_node", nodes: [], edges: [], prior_quality: "forzada" },
      ]),
    );
    expect(p.open).toBeNull();
    expect(p.closing?.text).toBe("Sobrevivió una");
    expect(p.bridges[0].quality).toBe("forzada");
  });

  it("tras la tercera conexión cierra, aunque el mapa llegue sin bloque", () => {
    const answered = [p1, p2, { ...p2, proposal_index: 3 }].flatMap((p) => [
      ["assistant", "", p] as ["assistant", string, BridgeProposalPayload],
      ["user", "[Validar] Sí"] as ["user", string],
    ]);
    const p = readBridges(turns(["assistant", "Mapa", bridge({})], ["user", "Empecemos"], ...answered, ["assistant", "Quedaron dos."]));
    expect(p.open).toBeNull();
    expect(p.closing).toEqual({ text: "Quedaron dos.", graph: { type: "graph_node", nodes: [], edges: [] } });
  });
});

describe("Caso real", () => {
  const scene = (over: Partial<RoleplayScenePayload>): RoleplayScenePayload => ({
    type: "roleplay_scene",
    act: 1,
    available_data: [],
    prior_move_consequence: null,
    decision_pressure: "¿Qué propones?",
    ...over,
  });

  it("empareja cada acto con la jugada y separa el cierre", () => {
    const p = readCase(
      turns(
        ["assistant", "", scene({})],
        ["user", "[Pregunto] Pido datos.\n\n¿Quién compra?"],
        ["assistant", "", scene({ act: 4, is_debrief: true, decision_pressure: null })],
      ),
    );
    expect(p.acts).toMatchObject([{ act: 1, move: "[Pregunto] Pido datos.\n\n¿Quién compra?" }]);
    expect(p.open).toBeNull();
    expect(p.debrief?.act).toBe(4);
  });

  it("la escena es lo que dice el personaje; antes venía en el bloque", () => {
    const text = (content: string, over: Partial<RoleplayScenePayload>) =>
      readCase(turns(["assistant", content, scene(over)])).open?.text;
    expect(text("Tengo veinte minutos.", { scene_text: "El profesor te mira" })).toBe("Tengo veinte minutos.");
    expect(text("", { scene_text: "El profesor te mira" })).toBe("El profesor te mira");
  });
});

describe("Método Feynman", () => {
  const child = (over: Partial<FeynmanPayload>): FeynmanPayload => ({
    type: "feynman",
    round: 1,
    child_question: "¿Me lo explicas?",
    jargon_detected: [],
    simplicity_score: null,
    ...over,
  });

  it("asigna simpleza y jerga a la explicación que las provocó", () => {
    const p = readFeynman(
      turns(
        ["assistant", "", child({})],
        ["user", "Es por estatus"],
        ["assistant", "", child({ round: 2, simplicity_score: 58, jargon_detected: ["estatus"] })],
      ),
    );
    expect(p.rounds).toMatchObject([{ round: 1, simplicity: 58, jargon: ["estatus"] }]);
    expect(p.open?.round).toBe(2);
  });

  it("cierra cuando el niño cuenta lo que entendió", () => {
    const p = readFeynman(turns(["assistant", "Compramos para pertenecer.", child({ round: 4, child_question: null })]));
    expect(p.open).toBeNull();
    expect(p.closing?.text).toBe("Compramos para pertenecer.");
  });
});

describe("Cazar errores", () => {
  const briefing = {
    type: "debugger" as const,
    text_with_errors: "Uno. Dos.",
    errors: [{ id: 1, position_hint: "Dos", correct_version: "2", explanation: "x" }],
  };
  it("guarda la revisión y el veredicto de Nova", () => {
    expect(readHunt(turns(["assistant", "Lee", briefing], ["user", "Mi revisión"], ["assistant", "**Veredicto**"]))).toEqual({
      briefing,
      report: "Mi revisión",
      verdict: "**Veredicto**",
    });
  });
});

describe("Texto sin preguntas", () => {
  it("quita solo las oraciones que preguntan y respeta los párrafos", () => {
    expect(withoutQuestions("Eso es el resultado. Fíjate: ¿qué llega de la luz? ¿Y qué falta?\n\nTienes dos días.")).toBe(
      "Eso es el resultado.\n\nTienes dos días.",
    );
    expect(withoutQuestions("Declara tu postura.\n\n- «La luz manda.»\n- «Manda el carbono.»\n\n¿Cuál defiendes?")).toBe(
      "Declara tu postura.\n\n- «La luz manda.»\n- «Manda el carbono.»",
    );
    expect(withoutQuestions("¿Por qué?")).toBe("");
  });

  it("o solo la última, cuando las demás son parte de lo que dice", () => {
    expect(withoutLastQuestion("¿Y las CAM? Abren de noche. ¿Cómo lo explicas?")).toBe("¿Y las CAM? Abren de noche.");
    expect(withoutLastQuestion("Hay excepciones.\n\n- ¿Cuál defiendes?")).toBe("Hay excepciones.");
    expect(withoutLastQuestion("Ya lo entendí.")).toBe("Ya lo entendí.");
  });
});

describe("Mensajes con etiqueta", () => {
  it("separa la etiqueta del texto", () => {
    const text = "[Defender] Sostengo mi posición.\n\nLa marca es información.";
    expect(messageTag(text)).toBe("defender");
    expect(messageBody(text)).toBe("La marca es información.");
    expect(messageBody("[Validar] Tiene sentido")).toBe("Tiene sentido");
    expect(messageBody("[Validar]\nPárrafo uno.\n\nPárrafo dos.")).toBe("Párrafo uno.\n\nPárrafo dos.");
    expect(messageTag("Sin etiqueta")).toBeNull();
  });
  it("promedia solo las notas que existen", () => {
    expect(averageGrade([50, null, 71])).toBe(61);
    expect(averageGrade([null])).toBeNull();
  });
});
