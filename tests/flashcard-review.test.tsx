import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FlashcardReview } from "@/components/flashcards/FlashcardReview";
import { RATINGS, returnLabel } from "@/components/flashcards/ratings";
import type { SparkFlashcard } from "@/modules/spark/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const card = (id: string, patch: Partial<SparkFlashcard> = {}) =>
  ({
    id,
    topic_id: null,
    front: `Pregunta ${id}`,
    back: `Respuesta ${id}`,
    hint: null,
    ease_factor: 2.5,
    interval_days: 1,
    repetitions: 0,
    ...patch,
  }) as SparkFlashcard;

const answer = (label: string) => {
  fireEvent.click(screen.getByRole("button", { name: "Ver respuesta" }));
  fireEvent.click(screen.getByRole("button", { name: new RegExp(label) }));
};

describe("FlashcardReview", () => {
  let ok = true;
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => ({
    ok,
    json: async () => (ok ? { ok: true } : { error: "Falló" }),
  }));

  beforeEach(() => {
    ok = true;
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("la que no se sabía vuelve al final antes de terminar", () => {
    render(<FlashcardReview cards={[card("a"), card("b")]} remaining={0} topicTitles={{}} />);
    answer("No la sabía");
    expect(screen.getAllByText("Pregunta b").length).toBeGreaterThan(0);
    answer("La sabía");
    expect(screen.getAllByText("Pregunta a").length).toBeGreaterThan(0);
    answer("La sabía");
    expect(screen.getByText("Repasaste 2 tarjetas")).toBeTruthy();
    expect(screen.getByText(/Te salieron 1 a la primera/)).toBeTruthy();
    expect(fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init.body)).quality)).toEqual([1, 4, 4]);
  });

  it("«Me costó» cuenta como sabida", () => {
    render(<FlashcardReview cards={[card("a")]} remaining={0} topicTitles={{}} />);
    answer("Me costó");
    expect(screen.getByText("Repasaste tu tarjeta")).toBeTruthy();
  });

  it("si no se guardó, la tarjeta vuelve a la fila", async () => {
    ok = false;
    render(<FlashcardReview cards={[card("a")]} remaining={0} topicTitles={{}} />);
    answer("La sabía");
    await waitFor(() => expect(screen.getAllByText("Pregunta a").length).toBeGreaterThan(0));
  });

  it("se puede hacer entera con el teclado", () => {
    render(<FlashcardReview cards={[card("a")]} remaining={0} topicTitles={{}} />);
    fireEvent.keyDown(window, { key: "4" });
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: " " });
    fireEvent.keyDown(window, { key: "4" });
    expect(screen.getByText("Repasaste tu tarjeta")).toBeTruthy();
  });
});

describe("returnLabel", () => {
  it("dice cuándo vuelve cada tarjeta", () => {
    const [again, hard, good] = RATINGS;
    expect(returnLabel(card("a"), again)).toBe("vuelve al final");
    expect(returnLabel(card("a"), hard)).toBe("mañana");
    expect(returnLabel(card("a", { repetitions: 1 }), good)).toBe("en 6 días");
    expect(returnLabel(card("a", { repetitions: 4, interval_days: 40 }), good)).toBe("en 3 meses");
  });
});
