import { describe, expect, it } from "vitest";

import { toNotes } from "@/lib/notes/blocks";
import { pagesToBlocks, type Piece } from "@/lib/notes/pdf-layout";

const CHAR = 5;

/** Un trozo de texto donde cada letra mide 5 puntos. */
const at = (x: number, y: number, text: string, more: Partial<Piece> = {}): Piece => ({
  text,
  x,
  y,
  width: text.length * CHAR,
  size: 10,
  font: "texto",
  ...more,
});

/** Un párrafo cortado en renglones de hasta 60 letras. */
function wrapped(text: string, y: number, x = 50): Piece[] {
  const lines = [""];
  for (const word of text.split(" ")) {
    const line = lines[lines.length - 1];
    if (`${line} ${word}`.trim().length > 60) lines.push(word);
    else lines[lines.length - 1] = `${line} ${word}`.trim();
  }
  return lines.map((line, i) => at(x, y + i * 14, line));
}

const read = (...pages: Piece[][]) => toNotes(pagesToBlocks(pages)).text;

const LEAF =
  "La fotosíntesis transforma la energía de la luz en energía química y ocurre en los cloroplastos de las hojas verdes de las plantas";

describe("pagesToBlocks", () => {
  it("une los renglones de un párrafo y separa los párrafos", () => {
    const second = "Después viene otra idea que también ocupa más de un renglón completo dentro de la misma página";
    expect(read([...wrapped(LEAF, 100), ...wrapped(second, 200)])).toBe(`${LEAF}\n\n${second}`);
  });

  it("deshace los guiones de corte", () => {
    const text = read([
      ...wrapped(LEAF, 100),
      at(50, 200, "Al final del día la planta guarda la energía como almi-"),
      at(50, 214, "dón en sus raíces."),
    ]);
    expect(text).toContain("como almidón en sus raíces.");
  });

  it("quita encabezados y números de página que se repiten", () => {
    const page = (n: number) => [
      at(50, 20, "Colegio San Mateo"),
      ...wrapped(`Página con la idea ${n}. ${LEAF}`, 100),
      at(280, 780, `Página ${n} de 3`),
    ];
    const text = read(page(1), page(2), page(3));
    expect(text).not.toContain("Colegio");
    expect(text).not.toMatch(/Página \d de 3/);
    expect(text).toContain("la idea 2.");
  });

  it("sigue el párrafo en la página siguiente", () => {
    const words = LEAF.split(" ");
    const [top, bottom] = [words.slice(0, 10).join(" "), words.slice(10).join(" ")];
    expect(read([...wrapped(LEAF, 100), at(50, 700, top)], wrapped(bottom, 60))).toContain(
      `${LEAF}\n\n${LEAF}`,
    );
  });

  it("lee dos columnas, una después de la otra", () => {
    const right = "La segunda columna empieza arriba y cuenta otra parte de la historia con sus propios renglones";
    expect(read([...wrapped(LEAF, 100), ...wrapped(right, 100, 400)])).toBe(`${LEAF}\n\n${right}`);
  });

  it("reconoce títulos por su tamaño o por su letra", () => {
    const text = read([
      at(50, 60, "La fotosíntesis", { size: 18, font: "negrita" }),
      at(50, 100, "Fase luminosa", { font: "negrita" }),
      ...wrapped(LEAF, 120),
    ]);
    expect(text).toBe(`## La fotosíntesis\n\n## Fase luminosa\n\n${LEAF}`);
  });

  it("junta las listas, con sus puntos partidos en varios renglones", () => {
    const text = read([
      ...wrapped(LEAF, 60),
      at(60, 200, "• ATP, que guarda la energía y la entrega enseguida a la"),
      at(70, 214, "fase siguiente."),
      at(60, 228, "• NADPH, que transporta electrones."),
    ]);
    expect(text).toContain(
      "- ATP, que guarda la energía y la entrega enseguida a la fase siguiente.\n- NADPH, que transporta electrones.",
    );
  });

  it("no junta frases sueltas de una diapositiva", () => {
    const slide = [
      "Cantidad que los compradores quieren adquirir a cada precio",
      "Ley de la demanda: si sube el precio, baja la cantidad",
      "Se desplaza por ingresos, gustos y precios de otros bienes",
    ];
    expect(read(slide.map((line, i) => at(50, 100 + i * 14, line)))).toBe(slide.join("\n\n"));
  });

  it("escribe cada fila de una tabla en un renglón", () => {
    const text = read([
      ...wrapped(LEAF, 60),
      at(50, 200, "Luz"),
      at(200, 200, "Acelera la fase luminosa"),
      at(50, 214, "Temperatura alta y seca"),
      at(200, 214, "Frena las enzimas"),
    ]);
    expect(text).toContain("- Luz: Acelera la fase luminosa\n- Temperatura alta y seca: Frena las enzimas");
  });

  it("respeta exponentes y subíndices", () => {
    const text = read([
      ...wrapped(LEAF, 60),
      at(50, 200, "Hay 10"),
      at(80, 196, "23", { size: 6, width: 6 }),
      at(86, 200, " moléculas de CO"),
      at(161, 203, "2", { size: 6, width: 3 }),
    ]);
    expect(text).toContain("Hay 10²³ moléculas de CO2");
  });

  it("se salta el índice", () => {
    const text = read([
      at(50, 60, "Fase luminosa ........................ 12"),
      ...wrapped(LEAF, 100),
    ]);
    expect(text).toBe(LEAF);
  });
});

describe("toNotes", () => {
  it("si no cabe, llega hasta un bloque entero y dice en qué página quedó", () => {
    const blocks = [1, 2, 3].map((page) => ({ kind: "text" as const, text: `Idea ${page}. ${LEAF}`, page }));
    const { text, last, cut } = toNotes(blocks, 300);
    expect(text).toBe(`Idea 1. ${LEAF}\n\nIdea 2. ${LEAF}`);
    expect(last?.page).toBe(2);
    expect(cut).toBe(true);
  });

  it("no repite el título de una diapositiva que continúa", () => {
    const slide = (text: string) => [
      { kind: "heading" as const, text: "La demanda" },
      { kind: "text" as const, text },
    ];
    expect(toNotes([...slide("Primera idea."), ...slide("Segunda idea.")]).text).toBe(
      "## La demanda\n\nPrimera idea.\n\nSegunda idea.",
    );
  });
});
