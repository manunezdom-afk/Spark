import { describe, expect, it } from "vitest";

import {
  gain,
  masteryAfter,
  masteryHistory,
  nextClimb,
  readProgress,
  scoreAt,
} from "@/lib/spark/mastery";
import { rankTopics } from "@/lib/spark/study-plan";

import { mastery, session, topic } from "./helpers";

const NOW = new Date("2026-12-24T15:00:00Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000);

/** Sesiones de un tema: [hace cuántos días, nota]. */
const graded = (topicId: string, ...items: [number, number][]) =>
  items.map(([days, score], i) =>
    session(`${topicId}-${i}`, {
      topic_ids: [topicId],
      score,
      ended_at: daysAgo(days).toISOString(),
    }),
  );

const options = (levels: Record<string, [score: number, sessions: number]>) =>
  rankTopics(
    {
      topics: Object.keys(levels).map((id) => topic(id)),
      mastery: Object.entries(levels)
        .filter(([, [, sessions]]) => sessions > 0)
        .map(([id, [mastery_score, total_sessions]]) => mastery(id, { mastery_score, total_sessions })),
      errors: [],
      completed: [],
    },
    NOW,
  );

describe("masteryHistory", () => {
  it("rehace el dominio sesión por sesión, de la más vieja a la más nueva", () => {
    const { before, points } = masteryHistory(
      "a",
      { score: 63, sessions: 4 },
      // Como llegan de la base: la más nueva primero, mezcladas con otras.
      [...graded("a", [2, 80], [10, 74], [20, 58], [30, 41]), ...graded("b", [1, 5])],
    );
    expect(before).toBeNull();
    expect(points.map((p) => p.grade)).toEqual([41, 58, 74, 80]);
    expect(points.map((p) => p.score)).toEqual([41, 50, 58, 63]);
  });

  it("coincide con lo que se fue guardando al terminar cada sesión", () => {
    const grades = [33, 71, 64, 90, 12, 88, 77];
    let score = 0;
    const saved = grades.map((grade, sessions) => (score = masteryAfter({ score, sessions }, grade)));
    const { points } = masteryHistory(
      "a",
      { score, sessions: grades.length },
      graded("a", ...grades.map((grade, i): [number, number] => [grades.length - i, grade])),
    );
    points.forEach((p, i) => expect(Math.abs(p.score - saved[i])).toBeLessThanOrEqual(1));
    expect(points.at(-1)?.score).toBe(score);
  });

  it("las sesiones que ya no están entran como su promedio", () => {
    // Cuatro sesiones que promedian 70; se conocen dos, de 90 y 90.
    const { before, points } = masteryHistory(
      "a",
      { score: 70, sessions: 4 },
      graded("a", [5, 90], [2, 90]),
    );
    expect(before).toBe(50);
    expect(points.map((p) => p.score)).toEqual([63, 70]);
  });

  it("no inventa nada con un tema sin sesiones ni con una sin nota", () => {
    const open = session("x", { topic_ids: ["a"], score: null, ended_at: null });
    expect(masteryHistory("a", { score: 0, sessions: 0 }, [open])).toEqual({ before: null, points: [] });
  });
});

describe("scoreAt", () => {
  it("da el dominio que tenía ese día", () => {
    const history = masteryHistory("a", { score: 50, sessions: 2 }, graded("a", [40, 30], [5, 70]));
    expect(scoreAt(history, daysAgo(50))).toBeNull();
    expect(scoreAt(history, daysAgo(30))).toBe(30);
    expect(scoreAt(history, NOW)).toBe(50);
  });
});

describe("nextClimb", () => {
  it("elige el tema al que menos le cuesta subir y dice con qué nota", () => {
    const climb = nextClimb(options({ lejos: [46, 1], cerca: [83, 2], arriba: [95, 3], nuevo: [0, 0] }));
    expect(climb).toMatchObject({ to: "Dominado", missing: 2 });
    expect(climb?.option.topic.id).toBe("cerca");
    // Esa nota sube de escalón; un punto menos, no.
    const grade = climb?.grade ?? 0;
    expect(masteryAfter({ score: 83, sessions: 2 }, grade)).toBe(85);
    expect(masteryAfter({ score: 83, sessions: 2 }, grade - 1)).toBe(84);
  });

  it("avisa cuando no alcanza con una sesión", () => {
    expect(nextClimb(options({ a: [50, 6] }))).toMatchObject({ to: "Firme", missing: 20 });
    expect(nextClimb(options({ a: [50, 6] }))?.grade).toBeGreaterThan(100);
  });

  it("sin temas por subir no hay nada que proponer", () => {
    expect(nextClimb(options({ a: [90, 2], b: [0, 0] }))).toBeNull();
  });
});

describe("readProgress", () => {
  const since = daysAgo(30);
  const all = options({ sube: [72, 4], baja: [60, 2], quieto: [88, 1], nuevo: [55, 2], sin: [0, 0] });
  const completed = [
    ...graded("sube", [60, 60], [50, 64], [10, 80], [5, 84]),
    ...graded("baja", [40, 80], [3, 40]),
    ...graded("quieto", [45, 88]),
    ...graded("nuevo", [9, 40], [4, 70]),
  ];

  it("cuenta los firmes de ahora y los de antes", () => {
    const progress = readProgress(all, completed, since);
    // Ahora: «sube» y «quieto». Hace un mes: «baja» y «quieto».
    expect(progress).toMatchObject({ firm: 2, firmBefore: 2, average: 69 });
  });

  it("muestra lo que subió, no lo que bajó ni lo que sigue igual", () => {
    const { rises } = readProgress(all, completed, since);
    expect(rises.map((r) => [r.topicId, gain(r)])).toEqual([
      ["nuevo", 15],
      ["sube", 10],
    ]);
    expect(rises[1].scores).toEqual([62, 68, 72]);
  });

  it("sin nada entrenado queda en cero", () => {
    expect(readProgress(options({ a: [0, 0] }), [], since)).toEqual({
      average: 0,
      firm: 0,
      firmBefore: 0,
      rises: [],
      climb: null,
    });
  });
});
