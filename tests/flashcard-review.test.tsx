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
    next_review_at: "2026-12-24T12:00:00Z",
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

describe("Practicar", () => {
  const TODAY = "2026-12-25T03:00:00Z";
  const later = { next_review_at: "2027-01-10T12:00:00Z" };
  const sent = () => fetchMock.mock.calls.map(([url, init]) => [url, JSON.parse(String(init.body)).quality]);
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => ({ ok: true, json: async () => ({ ok: true }) }));
  const practice = (cards: SparkFlashcard[]) =>
    render(<FlashcardReview cards={cards} remaining={0} topicTitles={{}} dueUntil={TODAY} back="/flashcards" />);

  beforeEach(() => {
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("acertar una que aún no toca no cambia su fecha; fallarla la trae mañana", () => {
    practice([card("a", later), card("b", later)]);
    answer("La sabía");
    expect(sent()).toEqual([]);
    answer("No la sabía");
    expect(sent()).toEqual([["/api/flashcards/b/review", 1]]);
    // Vuelve a preguntarse antes de terminar, pero ya no se guarda otra vez.
    answer("La sabía");
    expect(sent()).toHaveLength(1);
    expect(screen.getByText("Practicaste 2 tarjetas")).toBeTruthy();
  });

  it("la que tocaba hoy sí queda repasada", () => {
    practice([card("a")]);
    answer("La sabía");
    expect(sent()).toEqual([["/api/flashcards/a/review", 4]]);
    expect(screen.getByText(/fechas de repaso siguen igual/)).toBeTruthy();
  });
});

describe("corregir durante el repaso", () => {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => ({ ok: true, json: async () => ({ ok: true }) }));
  beforeEach(() => {
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
    render(<FlashcardReview cards={[card("a"), card("b")]} remaining={0} topicTitles={{}} />);
    fireEvent.click(screen.getByRole("button", { name: "Ver respuesta" }));
    fireEvent.click(screen.getByRole("button", { name: "Editar tarjeta" }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("guarda el cambio y sigue con la misma tarjeta", async () => {
    fireEvent.change(screen.getByLabelText("Respuesta"), { target: { value: "Otra respuesta" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(screen.getByText("Otra respuesta")).toBeTruthy());
    expect(fetchMock.mock.calls[0][0]).toBe("/api/flashcards/a");
    expect(screen.getByText("0 de 2")).toBeTruthy();
  });

  it("borrarla la saca de la cuenta", async () => {
    fireEvent.click(screen.getByRole("button", { name: "Borrar" }));
    await waitFor(() => expect(screen.getByText("0 de 1")).toBeTruthy());
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toEqual({ is_archived: true });
    expect(screen.getAllByText("Pregunta b").length).toBeGreaterThan(0);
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
