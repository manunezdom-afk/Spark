import { describe, expect, it } from "vitest";

import { firstWords } from "@/lib/ai/name-topic";
import { readTopicInput } from "@/lib/spark/topic-input";

describe("readTopicInput", () => {
  it("una línea corta es el nombre del tema", () => {
    expect(readTopicInput("  La fotosíntesis. ")).toEqual({ title: "La fotosíntesis", summary: null });
  });

  it("apuntes con título: usa la primera línea y guarda todo el texto", () => {
    const notes = "# La célula\n\nEs la unidad básica de la vida.";
    expect(readTopicInput(notes)).toEqual({ title: "La célula", summary: notes });
  });

  it("un párrafo sin título queda como apuntes para que el servidor lo nombre", () => {
    const notes = "La célula es la unidad básica de todos los seres vivos y puede ser procariota o eucariota según tenga núcleo.";
    expect(readTopicInput(notes)).toEqual({ title: "", summary: notes });
  });

  it("si los apuntes empiezan con una frase o una lista, no la usa de nombre", () => {
    const sentence = "La mitosis divide una célula en dos células iguales.\n\nFases: profase y metafase.";
    expect(readTopicInput(sentence)).toEqual({ title: "", summary: sentence });
    const list = "- Profase\n- Metafase";
    expect(readTopicInput(list)).toEqual({ title: "", summary: list });
  });

  it("vacío no es un tema", () => {
    expect(readTopicInput("  \n ")).toEqual({ title: "", summary: null });
  });
});

describe("firstWords", () => {
  it("resume unos apuntes cuando la IA no responde", () => {
    expect(firstWords("La célula es la unidad básica de la vida")).toBe("La célula es la unidad básica de…");
    expect(firstWords("Dos palabras")).toBe("Dos palabras");
  });
});
