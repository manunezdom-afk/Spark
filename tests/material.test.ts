import { describe, expect, it } from "vitest";

import { findMaterial } from "@/lib/spark/find-material";
import {
  currentPart,
  MATERIAL_LIMIT,
  spreadMaterial,
  splitMaterial,
} from "@/modules/spark/material";

/** Un capítulo: secciones con título y párrafos numerados. */
function chapter(sections: string[], paragraphs = 12): string {
  return sections
    .map((title, s) =>
      [
        `## ${title}`,
        ...Array.from(
          { length: paragraphs },
          (_, p) => `Idea ${s + 1}.${p + 1} sobre ${title.toLowerCase()}. ${"Esto lo explica con calma. ".repeat(18)}`,
        ),
      ].join("\n\n"),
    )
    .join("\n\n");
}

const LONG = chapter(["Antecedentes", "Patria Vieja", "Reconquista", "Patria Nueva"]);
const plain = (text: string) => text.replace(/\s+/g, " ").trim();

describe("splitMaterial", () => {
  it("deja enteros los apuntes que caben", () => {
    expect(splitMaterial("Una idea.")).toEqual(["Una idea."]);
    expect(splitMaterial("   ")).toEqual([]);
  });

  it("no pierde ni repite texto y ninguna parte se pasa", () => {
    const parts = splitMaterial(LONG);
    expect(parts.length).toBe(Math.ceil(LONG.length / MATERIAL_LIMIT));
    expect(plain(parts.join(" "))).toBe(plain(LONG));
    for (const part of parts) expect(part.length).toBeLessThanOrEqual(MATERIAL_LIMIT);
  });

  it("corta antes de un título si hay uno cerca", () => {
    const parts = splitMaterial(chapter(["Uno", "Dos"], 20), 12_000);
    expect(parts).toHaveLength(2);
    expect(parts[1].startsWith("## Dos")).toBe(true);
  });

  it("no deja una parte con dos líneas al final", () => {
    const parts = splitMaterial("Una oración cualquiera del texto. ".repeat(380));
    const sizes = parts.map((p) => p.length);
    expect(sizes).toHaveLength(2);
    expect(Math.min(...sizes)).toBeGreaterThan(Math.max(...sizes) * 0.6);
  });

  it("respeta el límite aunque el texto no tenga dónde cortar", () => {
    const parts = splitMaterial("a".repeat(31_000));
    expect(parts.join("")).toHaveLength(31_000);
    for (const part of parts) expect(part.length).toBeLessThanOrEqual(MATERIAL_LIMIT);
  });
});

describe("currentPart", () => {
  it("no parte lo que cabe en una sesión", () => {
    expect(currentPart("Apuntes cortos.", 3)).toBeNull();
    expect(currentPart(null, 0)).toBeNull();
  });

  it("avanza una parte por sesión y vuelve a empezar", () => {
    const total = splitMaterial(LONG).length;
    const numbers = Array.from({ length: total + 1 }, (_, done) => currentPart(LONG, done)?.number);
    expect(numbers).toEqual([...Array.from({ length: total }, (_, i) => i + 1), 1]);
  });

  it("nombra cada parte por la sección que más ocupa", () => {
    const text = chapter(["Uno", "Dos"], 20);
    expect(currentPart(text, 0)).toMatchObject({ number: 1, total: 2, title: "Uno" });
    expect(currentPart(text, 1)).toMatchObject({ number: 2, total: 2, title: "Dos" });
  });

  it("si una sección ocupa dos partes, la segunda es su continuación", () => {
    const text = chapter(["Uno", "Dos"], 40);
    const titles = Array.from({ length: 4 }, (_, done) => currentPart(text, done)?.title);
    expect(titles).toEqual(["Uno", "Uno (continuación)", "Dos", "Dos (continuación)"]);
    expect(currentPart(text, 0)?.next).toBe("Uno (continuación)");
  });

  it("sin títulos propios usa las primeras palabras", () => {
    const text = `# Resumen\n\n${"El agua hierve a cien grados en la costa. ".repeat(600)}`;
    expect(currentPart(text, 1)?.title).toBe("El agua hierve a cien grados en…");
  });
});

describe("spreadMaterial", () => {
  it("toma pasajes de principio a fin sin pasarse", () => {
    const text = spreadMaterial(LONG, 6000, () => 0)!;
    expect(text.length).toBeLessThanOrEqual(6000);
    for (const title of ["antecedentes", "patria vieja", "reconquista", "patria nueva"]) {
      expect(text).toContain(`sobre ${title}`);
    }
  });

  it("cambia de pasajes y deja enteros los apuntes cortos", () => {
    expect(spreadMaterial(LONG, 6000, () => 0)).not.toBe(spreadMaterial(LONG, 6000, () => 0.99));
    expect(spreadMaterial(" Corto. ")).toBe("Corto.");
    expect(spreadMaterial(null)).toBeNull();
  });
});

describe("findMaterial", () => {
  const notes = `${LONG}\n\n## Anexo\n\nLa batalla de Maipú aseguró la independencia el 5 de abril de 1818.`;

  it("encuentra lo que se pregunta aunque esté al final", () => {
    expect(findMaterial(notes, "¿Qué pasó en Maipú?")).toContain("5 de abril de 1818");
  });

  it("trae también lo que rodea a la respuesta", () => {
    const text = findMaterial(notes, "¿Qué pasó en Maipú?")!;
    expect(text).toContain("Idea 4.12");
    expect(text).not.toContain("Idea 1.1 ");
  });

  it("si la pregunta no toca los apuntes, manda un poco de todo", () => {
    const text = findMaterial(notes, "¿Qué hago hoy?", 6000)!;
    expect(text.length).toBeLessThanOrEqual(6000);
    expect(text).toContain("sobre antecedentes");
  });

  it("deja enteros los apuntes cortos", () => {
    expect(findMaterial("La mitosis tiene cuatro fases.", "¿Cuántas?")).toBe("La mitosis tiene cuatro fases.");
    expect(findMaterial(null, "¿Cuántas?")).toBeNull();
  });
});
