import { describe, expect, it } from "vitest";

import {
  compareIdeas,
  ideaCard,
  MAX_IDEAS,
  readIdeas,
  recallFeedback,
  recallHint,
  recallScore,
  splitIdeas,
} from "@/lib/spark/recall";

const NOTES = `# La mitosis
La mitosis es la división de una célula en dos células hijas idénticas. Ocurre en células somáticas.

Fases:
- Profase: los cromosomas se condensan y desaparece el núcleo.
- Metafase: los cromosomas se alinean en el ecuador de la célula.
1. Anafase: las cromátidas hermanas se separan hacia los polos.
**Telofase**: se forman dos núcleos nuevos.
¿Por qué no hay mitosis en las neuronas?`;

describe("splitIdeas", () => {
  it("saca una idea por oración, sin títulos, viñetas ni preguntas", () => {
    expect(splitIdeas(NOTES)).toEqual([
      "La mitosis es la división de una célula en dos células hijas idénticas.",
      "Ocurre en células somáticas.",
      "Profase: los cromosomas se condensan y desaparece el núcleo.",
      "Metafase: los cromosomas se alinean en el ecuador de la célula.",
      "Anafase: las cromátidas hermanas se separan hacia los polos.",
      "Telofase: se forman dos núcleos nuevos.",
    ]);
  });

  it("no corta en las abreviaturas ni repite ideas", () => {
    expect(
      splitIdeas("Roma se fundó en el 753 a. C. según la tradición.\nEl Dr. Fleming descubrió la penicilina en 1928. El Dr. Fleming descubrió la penicilina en 1928."),
    ).toEqual([
      "Roma se fundó en el 753 a. C. según la tradición.",
      "El Dr. Fleming descubrió la penicilina en 1928.",
    ]);
  });

  it("entiende los bloques de Kairos", () => {
    expect(
      splitIdeas("#### Clase 3\n**Definición — Ósmosis**: paso de agua por una membrana\n**Concepto (IA)**: Difusión — movimiento de más a menos concentración\n> La célula gasta energía en el transporte activo."),
    ).toEqual([
      "Ósmosis: paso de agua por una membrana",
      "Difusión — movimiento de más a menos concentración",
      "La célula gasta energía en el transporte activo.",
    ]);
  });

  it("con muchos apuntes elige pocas, de todas las partes y en orden", () => {
    const long = Array.from({ length: 90 }, (_, i) => `La batalla número ${i + 10} ocurrió cerca del río Maule.`);
    const ideas = splitIdeas(long.join("\n"));
    expect(ideas).toHaveLength(MAX_IDEAS);
    const places = ideas.map((idea) => long.indexOf(idea));
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(places[0]).toBeLessThan(10);
    expect(places.at(-1)).toBeGreaterThan(80);
  });
});

describe("compareIdeas", () => {
  const ideas = splitIdeas(NOTES);
  const said = (text: string) =>
    compareIdeas(text, ideas, "La mitosis").flatMap((i, n) => (i.remembered ? [n] : []));

  it("reconoce la idea aunque cambien las palabras", () => {
    expect(said("En la metafase el cromosoma queda alineado en el ecuador celular")).toEqual([3]);
    expect(said("anafase: se separa la cromátida hermana y va a un polo")).toEqual([4]);
    expect(said("Una célula se divide y salen dos hijas idénticas")).toEqual([0]);
  });

  it("con nombres y fechas basta un resumen; lo que no se dijo queda afuera", () => {
    const history = splitIdeas(`Contexto: en 1808 Napoleón invade España y captura al rey Fernando VII.
La Junta jura lealtad al rey, pero toma medidas propias como abrir los puertos al comercio.
La batalla de Rancagua, en octubre de 1814, termina con la derrota patriota. Los líderes huyen a Mendoza.
El Ejército Libertador cruza los Andes y vence en Chacabuco el 12 de febrero de 1817.
Reconquista (1814-1817): vuelven las autoridades españolas; Manuel Rodríguez organiza guerrillas.`);
    const answer =
      "Napoleon invadió españa en 1808 y tomó preso al rey. Perdieron en Rancagua en 1814 y se fueron a Mendoza. San Martin cruzó los andes y ganaron en Chacabuco.";
    expect(compareIdeas(answer, history, "Independencia de Chile").map((i) => i.remembered)).toEqual([
      true, false, true, true, true, false,
    ]);
  });

  it("lo que se repite en varias ideas no basta para darlas por dichas", () => {
    const market = splitIdeas(`Ley de la demanda: si sube el precio, baja la cantidad demandada.
Bienes sustitutos: si sube el precio de uno, aumenta la demanda del otro.
Bienes complementarios: si sube el precio de uno, cae la demanda del otro.
Si el precio está sobre el equilibrio hay excedente.
El equilibrio se da donde se cruzan las curvas.`);
    const answer =
      "se cruzan en el equilibrio. si sube el precio baja la cantidad demandada. los bienes sustitutos son como el te y el cafe, si sube uno aumenta la demanda del otro";
    expect(compareIdeas(answer, market, "Oferta y demanda").map((i) => i.remembered)).toEqual([
      true, true, false, false, true,
    ]);
  });

  it("nombrar el tema o una palabra suelta no alcanza", () => {
    expect(said("la mitosis")).toEqual([]);
    expect(said("los cromosomas de la célula")).toEqual([]);
    expect(said("no me acuerdo de nada")).toEqual([]);
  });

  it("da pistas de lo que falta, sin repetirlas", () => {
    const compared = compareIdeas("", ideas, "La mitosis");
    expect(recallHint(compared, "La mitosis", [])).toBe("su definición");
    expect(recallHint(compared, "La mitosis", ["su definición"])).toBe("somáticas");
    expect(recallHint(compared, "La mitosis", ["su definición", "somáticas"])).toBe("Profase");
    expect(recallHint(compared.map((i) => ({ ...i, remembered: true })), "La mitosis", [])).toBeNull();
  });
});

describe("readIdeas", () => {
  it("acepta lo que manda la pantalla y rechaza lo demás", () => {
    expect(readIdeas([{ text: " Una idea ", remembered: true }, { text: "Otra" }])).toEqual([
      { text: "Una idea", remembered: true },
      { text: "Otra", remembered: false },
    ]);
    for (const wrong of [null, "x", [], [null], [{ text: "" }], [{ text: "a".repeat(400) }]]) {
      expect(readIdeas(wrong)).toBeNull();
    }
    expect(readIdeas(Array.from({ length: 13 }, () => ({ text: "x" })))).toBeNull();
  });
});

describe("ideaCard", () => {
  it("pregunta por el término cuando la idea lo define", () => {
    expect(ideaCard("Metafase: los cromosomas se alinean en el ecuador.", "La mitosis")).toEqual({
      front: "¿Qué recuerdas de «Metafase»?",
      back: "Los cromosomas se alinean en el ecuador.",
    });
    expect(ideaCard("La ósmosis es el paso de agua por una membrana.", "Transporte")).toEqual({
      front: "¿Qué es la ósmosis?",
      back: "El paso de agua por una membrana.",
    });
    expect(ideaCard("Los ribosomas son estructuras que fabrican proteínas.", "La célula").front).toBe(
      "¿Qué son los ribosomas?",
    );
  });

  it("en las demás deja un hueco en lo más importante", () => {
    expect(ideaCard("La Primera Junta se formó en 1810 en Santiago.", "Independencia")).toEqual({
      front: "Completa: La Primera Junta se formó en _____ en Santiago.",
      back: "1810",
    });
    expect(ideaCard("Ocurre en células somáticas.", "La mitosis")).toEqual({
      front: "Completa: Ocurre en células _____.",
      back: "somáticas",
    });
  });

  it("tapa el nombre completo, y en todas partes si se repite", () => {
    expect(ideaCard("O'Higgins asume como Director Supremo.", "Independencia").front).toBe(
      "Completa: O'Higgins asume como _____.",
    );
    expect(
      ideaCard("Se declara el 12 de febrero de 1818 y se asegura en Maipú, en abril de 1818.", "Independencia"),
    ).toEqual({
      front: "Completa: Se declara el 12 de febrero de _____ y se asegura en Maipú, en abril de _____.",
      back: "1818",
    });
  });

  it("no hace preguntas raras con comienzos que no nombran nada", () => {
    for (const idea of [
      "Una de las causas es la crisis económica de 1929.",
      "Esto es importante porque cambia la presión de la sangre.",
      "En la membrana es donde ocurre el intercambio.",
    ]) {
      expect(ideaCard(idea, "Tema").front).toMatch(/^Completa: /);
    }
  });
});

describe("resultado", () => {
  const ideas = (...marks: boolean[]) => marks.map((remembered, i) => ({ text: `idea ${i}`, remembered }));

  it("la nota es la parte que se recordó", () => {
    expect(recallScore(ideas(true, true, false))).toBe(67);
    expect(recallScore(ideas(false))).toBe(0);
    expect(recallScore([])).toBe(0);
  });

  it("lo cuenta en palabras y en singular cuando falta una", () => {
    expect(recallFeedback(ideas(true, true, true))).toMatch(/Recordaste las 3 ideas/);
    expect(recallFeedback(ideas(true, true, false))).toMatch(/2 de 3 ideas\. La que faltó ya es una tarjeta/);
    expect(recallFeedback(ideas(true, false, false))).toMatch(/Las 2 que faltaron ya son tarjetas/);
    expect(recallFeedback(ideas(false, false))).toMatch(/no salió ninguna de las 2 ideas/);
  });
});
