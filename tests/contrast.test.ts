import { describe, expect, it } from "vitest";

import {
  buildContrastReport,
  countRight,
  parseContrastReport,
  usableContrast,
  type Side,
} from "@/modules/spark/contrast";
import type { ContrastCase, ContrastPayload } from "@/modules/spark/types";

const one = (text: string, answer: Side): ContrastCase => ({ text, answer, why: "Por el detalle." });

const payload = (over: Partial<ContrastPayload> = {}): ContrastPayload => ({
  type: "contrast",
  concept_a: "Mitosis",
  concept_b: "Meiosis",
  difference: "Una copia y la otra mezcla.",
  cases: [
    one("Se repara la piel después de una herida.", "a"),
    one("Se forman los espermatozoides.", "b"),
    one("Una célula da dos iguales.", "a"),
    one("Una célula da cuatro distintas.", "b"),
    one("Crece una raíz.", "a"),
    one("Se forman los óvulos.", "b"),
  ],
  ...over,
});

describe("los casos que propone Nova", () => {
  it("sirven si hay suficientes de las dos ideas", () => {
    expect(usableContrast(payload())?.cases).toHaveLength(6);
    expect(usableContrast(payload({ cases: payload().cases.slice(0, 3) }))).toBeNull();
    expect(usableContrast(payload({ cases: payload().cases.map((c) => ({ ...c, answer: "a" })) }))).toBeNull();
  });

  it("no sirven si las dos ideas son la misma o falta una", () => {
    expect(usableContrast(payload({ concept_b: "mitosis" }))).toBeNull();
    expect(usableContrast(payload({ concept_a: "  " }))).toBeNull();
  });

  it("quita el caso que nombra la respuesta, si quedan bastantes", () => {
    const told = one("La meiosis ocurre aquí.", "b");
    expect(usableContrast(payload({ cases: [...payload().cases, told] }))?.cases).toHaveLength(6);
    const few = payload().cases.slice(0, 3);
    expect(usableContrast(payload({ cases: [...few, told] }))?.cases).toHaveLength(4);
  });
});

describe("lo que decidió", () => {
  const picks: Side[] = ["a", "a", "a", "b", "a", "b"];

  it("se arma para que Nova lo lea y se recupera igual al volver", () => {
    const sent = { picks, difference: "Una hace copias.\n\nLa otra, células para reproducirse." };
    const text = buildContrastReport(payload(), sent);
    expect(text).toContain("• Caso 1: elegí «Mitosis», bien");
    expect(text).toContain("• Caso 2: elegí «Mitosis», era «Meiosis»");
    expect(parseContrastReport(text, payload())).toEqual(sent);
  });

  it("cuenta los que salieron bien", () => {
    expect(countRight(payload(), picks)).toBe(5);
    expect(countRight(payload(), [])).toBe(0);
  });
});
