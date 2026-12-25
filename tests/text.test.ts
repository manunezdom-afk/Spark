import { describe, expect, it } from "vitest";
import { closeMarks, ofTopic } from "@/lib/utils/text";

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

describe("ofTopic", () => {
  it("une «de» con el artículo del título", () => {
    expect(ofTopic("La mitosis")).toBe("de la mitosis");
    expect(ofTopic("El delito")).toBe("del delito");
    expect(ofTopic("Los verbos")).toBe("de los verbos");
    expect(ofTopic("Derivadas")).toBe("de Derivadas");
    expect(ofTopic("Laboratorio 2")).toBe("de Laboratorio 2");
    expect(ofTopic("Elasticidad")).toBe("de Elasticidad");
  });
});
