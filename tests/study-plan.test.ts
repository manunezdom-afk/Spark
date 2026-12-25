import { describe, expect, it } from "vitest";

import {
  buildStudyPlan,
  chooseMethods,
  methodsFor,
  sessionHref,
  type StudySnapshot,
} from "@/lib/spark/study-plan";

import { errorPattern, mastery, session, topic } from "./helpers";

const NOW = new Date("2026-12-24T12:00:00.000Z");
const RECENT = "2026-12-24T09:00:00.000Z";

function plan(patch: Partial<StudySnapshot>) {
  return buildStudyPlan(
    {
      topics: [],
      mastery: [],
      errors: [],
      completed: [],
      activeSessions: [],
      cardsDue: 0,
      deadline: null,
      ...patch,
    },
    NOW,
  );
}

describe("chooseMethods", () => {
  const pick = (score: number, extra = {}) =>
    chooseMethods({ score, sessions: 1, openErrors: 0, ...extra })[0].engine;

  it("sube de método con el nivel: entender, explicar, ejercitar, rendir", () => {
    expect(chooseMethods({ score: 0, sessions: 0, openErrors: 0 })[0].engine).toBe("socratic");
    expect(pick(30)).toBe("socratic");
    expect(pick(60)).toBe("feynman");
    expect(pick(75)).toBe("practice");
    expect(pick(92)).toBe("oral");
  });

  it("con errores abiertos propone cazarlos y dice cuántos son", () => {
    const [first] = chooseMethods({ score: 80, sessions: 3, openErrors: 2 });
    expect(first).toEqual({
      engine: "debugger",
      reason: "Tienes 2 errores por corregir en este tema.",
    });
  });

  it("no repite el método recién usado ni ofrece dos veces el mismo", () => {
    expect(pick(60, { lastEngine: "feynman" })).toBe("contrast");
    expect(pick(60, { openErrors: 1, lastEngine: "debugger" })).toBe("feynman");
    const [a, b] = chooseMethods({ score: 60, sessions: 2, openErrors: 1, lastEngine: "feynman" });
    expect(a.engine).not.toBe(b.engine);
  });
});

describe("methodsFor", () => {
  const level = { score: 60, sessions: 2, openErrors: 0 };
  const withNotes = topic("a", { summary: "La fotosíntesis ocurre en los cloroplastos." });
  const first = (option: Partial<Parameters<typeof methodsFor>[0]>, withoutNova = false) =>
    methodsFor({ topic: withNotes, level, due: true, ...option }, withoutNova)[0].engine;

  it("cuando toca repaso y hay apuntes, propone recordarlo sin mirar", () => {
    expect(first({})).toBe("recall");
    expect(first({ topic: topic("a", { source_note_ids: ["n1"] }) })).toBe("recall");
    expect(first({ due: false })).toBe("feynman");
    expect(first({ topic: topic("a") })).toBe("feynman");
  });

  it("antes van los errores, y no se repite dos veces seguidas", () => {
    expect(first({ level: { ...level, openErrors: 1 } })).toBe("debugger");
    expect(first({ level: { ...level, lastEngine: "recall" } })).toBe("feynman");
    expect(first({ level: { ...level, lastEngine: "cloze" } })).toBe("feynman");
  });

  it("si el tema está flojo, el repaso parte con pistas", () => {
    expect(first({ level: { ...level, score: 40 } })).toBe("cloze");
  });

  it("sin Nova propone los dos que no la necesitan, y el recién hecho al final", () => {
    const offline = (option: { topic?: typeof withNotes; score?: number; lastEngine?: "recall" | "cloze" }) =>
      methodsFor(
        { topic: withNotes, due: false, ...option, level: { ...level, score: 60, ...option } },
        true,
      ).map((m) => m.engine);
    expect(offline({})).toEqual(["recall", "cloze"]);
    expect(offline({ score: 30 })).toEqual(["cloze", "recall"]);
    expect(offline({ score: 30, lastEngine: "cloze" })).toEqual(["recall", "cloze"]);
    // Sin apuntes no hay de dónde sacar los huecos: primero, lo que recuerda.
    expect(offline({ score: 30, topic: topic("a") })).toEqual(["recall", "cloze"]);
  });
});

describe("buildStudyPlan", () => {
  it("sin Nova propone solo lo que funciona sin ella", () => {
    const notes = topic("con", { summary: "Unos apuntes." });
    const steps = plan({
      topics: [topic("sin"), notes],
      activeSessions: [
        session("nova", { status: "active", topic_ids: ["sin"], started_at: RECENT }),
        session("prueba", {
          status: "active",
          engine: "test_alternativas",
          topic_ids: ["sin"],
          started_at: RECENT,
        }),
      ],
      cardsDue: 2,
      deadline: { days: 1, name: null },
      withoutNova: true,
    });
    expect(steps.map((s) => [s.engine, s.title])).toEqual([
      ["test_alternativas", "Tema sin"],
      [null, "Repasa 2 tarjetas"],
      ["cloze", "Tema con"],
    ]);
    // Sin apuntes en ningún tema, igual queda algo que hacer.
    expect(plan({ topics: [topic("sin")], withoutNova: true })[0].engine).toBe("recall");
  });

  it("sin temas no propone nada", () => {
    expect(plan({ cardsDue: 3 })).toEqual([]);
  });

  it("ordena: prueba cercana, sesión abierta, tarjetas", () => {
    const steps = plan({
      topics: [topic("a"), topic("b")],
      activeSessions: [session("s1", { status: "active", topic_ids: ["a"], started_at: RECENT })],
      cardsDue: 6,
      deadline: { days: 1, name: null },
    });
    expect(steps.map((s) => s.title)).toEqual(["Tu prueba es mañana", "Tema a", "Repasa 6 tarjetas"]);
  });

  it("el simulacro parte con los temas de esa prueba", () => {
    const topics = [topic("a", { title: "La Guerra del Pacífico", category: "Historia" }), topic("b")];
    const href = (name: string) => plan({ topics, deadline: { days: 3, name } })[0];
    expect(href("Examen de Historia")).toMatchObject({ href: "/tests/new?topic=a" });
    expect(href("Examen de Química")).toMatchObject({ href: "/tests/new" });
  });

  it("una prueba lejana no desplaza el resto", () => {
    expect(plan({ topics: [topic("a")], deadline: { days: 20, name: "Cálculo" } })[0].title).toBe("Tema a");
  });

  it("pone primero el tema con errores o por repasar y al final los de ejemplo", () => {
    const steps = plan({
      topics: [
        topic("demo", { is_demo: true }),
        topic("bien"),
        topic("nuevo"),
        topic("errores"),
        topic("vencido"),
      ],
      mastery: [
        mastery("bien", { mastery_score: 90 }),
        mastery("errores", { mastery_score: 70 }),
        mastery("vencido", { mastery_score: 40, next_review_at: "2026-12-20T12:00:00.000Z" }),
      ],
      errors: [errorPattern("e1", "errores")],
    });
    expect(steps.map((s) => s.title)).toEqual(["Tema vencido", "Tema errores", "Tema nuevo"]);
    expect(steps[1]).toMatchObject({ kind: "train", engine: "debugger", topicIds: ["errores"] });
  });

  it("no propone dos veces el tema que ya tiene una sesión abierta", () => {
    const steps = plan({
      topics: [topic("a")],
      activeSessions: [session("s1", { status: "active", topic_ids: ["a"], started_at: RECENT })],
    });
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ kind: "link", href: "/sessions/s1", sessionId: "s1", cta: "Continuar" });
  });

  it("una sesión a medias de hace una semana no se roba el primer lugar", () => {
    const steps = plan({
      topics: [topic("a")],
      activeSessions: [
        session("s1", { status: "active", topic_ids: ["a"], started_at: "2026-12-16T12:00:00.000Z" }),
      ],
    });
    expect(steps[0]).toMatchObject({ kind: "train", topicIds: ["a"] });
  });

  it("si acabas de hacer una prueba, no pide otro simulacro", () => {
    const done = session("t1", { engine: "test_alternativas", topic_ids: ["a"], ended_at: RECENT });
    const steps = plan({ topics: [topic("a")], completed: [done], deadline: { days: 2, name: null } });
    expect(steps[0].title).toBe("Tema a");
  });
});

describe("sessionHref", () => {
  it("lleva cada sesión a su pantalla", () => {
    expect(sessionHref({ id: "x", engine: "debugger", status: "active" })).toBe("/sessions/x");
    expect(sessionHref({ id: "x", engine: "debugger", status: "completed" })).toBe("/sessions/x/summary");
    expect(sessionHref({ id: "x", engine: "test_desarrollo", status: "active" })).toBe("/tests/x/take");
    expect(sessionHref({ id: "x", engine: "test_alternativas", status: "completed" })).toBe("/tests/x/results");
  });
});
