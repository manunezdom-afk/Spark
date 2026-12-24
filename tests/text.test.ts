import { describe, expect, it } from "vitest";
import { closeMarks } from "@/lib/utils/text";

describe("Texto que todavía se está escribiendo", () => {
  it("cierra la marca abierta para que no se vean asteriscos", () => {
    expect(closeMarks("**Dónde estuviste só")).toBe("**Dónde estuviste só**");
    expect(closeMarks("Bien. *Deja el bolí")).toBe("Bien. *Deja el bolí*");
    expect(closeMarks("**Veredicto.*")).toBe("**Veredicto.**");
    expect(closeMarks("Hola **")).toBe("Hola ");
  });

  it("no toca lo que ya está cerrado ni las viñetas", () => {
    for (const text of ["**Bien.** Sigue.", "Uno\n* Dos", "Sin marcas", ""]) {
      expect(closeMarks(text)).toBe(text);
    }
  });
});
