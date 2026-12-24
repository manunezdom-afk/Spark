import { describe, expect, it } from "vitest";

import { rankTopics } from "@/lib/spark/study-plan";
import { nextReviewLabel, topicNeed, topicStage } from "@/lib/spark/topic-status";

import { errorPattern, mastery, topic } from "./helpers";

const NOW = new Date("2026-12-24T15:00:00Z");
const PAST = "2026-12-23T15:00:00Z";

describe("rankTopics", () => {
  it("pone primero lo que más lo necesita y al final los ejemplos", () => {
    const ranked = rankTopics(
      {
        topics: [
          topic("ejemplo", { is_demo: true }),
          topic("firme"),
          topic("nuevo"),
          topic("repaso"),
          topic("error"),
        ],
        mastery: [
          mastery("firme", { mastery_score: 90 }),
          mastery("repaso", { mastery_score: 80, next_review_at: PAST }),
          mastery("error", { mastery_score: 60 }),
        ],
        errors: [errorPattern("e1", "error")],
        completed: [],
      },
      NOW,
    );
    expect(ranked.map((o) => o.topic.id)).toEqual(["error", "repaso", "nuevo", "firme", "ejemplo"]);
    expect(ranked.map(topicNeed)).toEqual([
      "1 error por corregir",
      "Le toca repaso",
      "Sin entrenar",
      null,
      "Sin entrenar",
    ]);
  });
});

describe("topicStage", () => {
  it.each([
    [0, 0, "Sin entrenar"],
    [0, 1, "Empezando"],
    [44, 2, "Empezando"],
    [45, 2, "En camino"],
    [70, 2, "Firme"],
    [85, 2, "Dominado"],
    [100, 9, "Dominado"],
  ])("con %i puntos y %i sesiones es «%s»", (score, sessions, stage) => {
    expect(topicStage({ score, sessions })).toBe(stage);
  });
});

describe("nextReviewLabel", () => {
  it("cuenta días de calendario en la zona de la persona", () => {
    // 01:00 UTC del 25 todavía es 24 en Santiago.
    expect(nextReviewLabel("2026-12-25T01:00:00Z", NOW, "America/Santiago")).toBe("Repaso hoy");
    expect(nextReviewLabel("2026-12-25T15:00:00Z", NOW, "America/Santiago")).toBe("Repaso mañana");
    expect(nextReviewLabel("2026-12-30T15:00:00Z", NOW, "America/Santiago")).toBe("Repaso en 6 días");
  });
});
