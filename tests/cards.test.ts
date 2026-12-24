import { describe, expect, it } from "vitest";

import { buildDecks, cardStage, forecast, parseCards, type CardInfo } from "@/lib/spark/cards";

const NOW = new Date("2026-12-24T15:00:00Z");
const DAY = 86_400_000;

let id = 0;
const card = (topic_id: string | null, inDays: number, patch: Partial<CardInfo> = {}): CardInfo => ({
  id: `c${(id += 1)}`,
  topic_id,
  interval_days: 1,
  last_reviewed_at: "2026-12-20T12:00:00Z",
  next_review_at: new Date(NOW.getTime() + inDays * DAY).toISOString(),
  ...patch,
});

describe("cardStage", () => {
  it("es nueva hasta el primer repaso y firme desde tres semanas", () => {
    expect(cardStage(card("a", 0, { last_reviewed_at: null, interval_days: 30 }))).toBe("nueva");
    expect(cardStage(card("a", 0, { interval_days: 6 }))).toBe("aprendiendo");
    expect(cardStage(card("a", 0, { interval_days: 21 }))).toBe("firme");
  });
});

describe("buildDecks", () => {
  it("junta por tema y pone primero lo que toca hoy", () => {
    const decks = buildDecks(
      [card("a", 3), card("a", 4), card("a", 9), card("b", -1), card(null, 2, { interval_days: 40 })],
      NOW,
    );
    expect(decks.map((d) => [d.topicId, d.total, d.due])).toEqual([["b", 1, 1], ["a", 3, 0], [null, 1, 0]]);
    expect(decks[2].stages).toEqual({ nueva: 0, aprendiendo: 0, firme: 1 });
  });
});

describe("forecast", () => {
  it("suma las atrasadas a hoy y deja fuera lo lejano", () => {
    const cards = [card("a", -5), card("a", 0), card("a", 1), card("a", 1), card("a", 6), card("a", 30)];
    expect(forecast(cards, NOW, "America/Santiago")).toEqual([2, 2, 0, 0, 0, 0, 1]);
  });

  it("cuenta los días de la persona, no los del servidor", () => {
    // 01:00 UTC del 25 todavía es el 24 en Santiago.
    const late = card("a", 0, { next_review_at: "2026-12-25T01:00:00Z" });
    expect(forecast([late], NOW, "America/Santiago")[0]).toBe(1);
    expect(forecast([late], NOW, "UTC")[1]).toBe(1);
  });
});

describe("parseCards", () => {
  const fronts = (text: string) => parseCards(text).map((c) => c.front);

  it("lee una tarjeta por línea con el separador que se use", () => {
    for (const s of [" ; ", "\t", " :: ", " = ", " - ", ": "]) {
      expect(parseCards(`Mitosis${s}División celular\nMeiosis${s}Forma gametos`)).toEqual([
        { front: "Mitosis", back: "División celular" },
        { front: "Meiosis", back: "Forma gametos" },
      ]);
    }
  });

  it("elige el separador de la mayoría y parte solo en el primero", () => {
    expect(parseCards("Año 1789: ¿qué pasó?;Revolución francesa; cae la Bastilla\nPolis;Ciudad griega")).toEqual([
      { front: "Año 1789: ¿qué pasó?", back: "Revolución francesa; cae la Bastilla" },
      { front: "Polis", back: "Ciudad griega" },
    ]);
  });

  it("sigue la respuesta en las líneas sin separador", () => {
    expect(parseCards("Fases ; Profase\nMetafase\n\nHuso ; Mueve cromosomas")).toEqual([
      { front: "Fases", back: "Profase\nMetafase" },
      { front: "Huso", back: "Mueve cromosomas" },
    ]);
  });

  it("entiende pares de pregunta y respuesta", () => {
    expect(parseCards("P: ¿Qué es la polis?\nR: Una ciudad: con gobierno propio\n\nPregunta: ¿Y el ágora?\nRespuesta: La plaza")).toEqual([
      { front: "¿Qué es la polis?", back: "Una ciudad: con gobierno propio" },
      { front: "¿Y el ágora?", back: "La plaza" },
    ]);
  });

  it("ignora títulos, viñetas y mitades vacías", () => {
    expect(fronts("Unidad 1\n- Ágora ; Plaza\n• Polis ; Ciudad\nSola ;\n; Sin pregunta")).toEqual(["Ágora", "Polis"]);
    expect(parseCards("Un párrafo cualquiera sin nada que separar")).toEqual([]);
    expect(parseCards("")).toEqual([]);
  });
});
