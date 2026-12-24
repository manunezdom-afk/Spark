import { describe, expect, it } from "vitest";

import { examTopics, isExamAbout, isExamTitle, nextFocusExam } from "@/lib/spark/exams";

const NOW = new Date("2026-12-24T15:00:00.000Z");
const ZONE = "America/Santiago";

describe("pruebas del calendario de Focus", () => {
  it.each(["Prueba de Cálculo", "EXAMEN final Historia", "Certamen 2", "Control 3: álgebra", "Entrega informe química"])(
    "reconoce «%s»",
    (title) => expect(isExamTitle(title)).toBe(true),
  );

  it.each([
    "Estudiar para la prueba de cálculo",
    "Control médico",
    "Examen de sangre",
    "Prueba de vestido",
    "Entrega del paquete",
    "Almuerzo con Ana",
    "Comprobar el horario",
  ])("no confunde «%s»", (title) => expect(isExamTitle(title)).toBe(false));

  it("toma la primera y cuenta los días en la zona de la persona", () => {
    const events = [
      { title: "Clase", start_time: "2026-12-25T12:00:00.000Z" },
      // En Santiago todavía es 27 de diciembre.
      { title: " Prueba de Física ", start_time: "2026-12-28T01:00:00.000Z" },
      { title: "Examen de Historia", start_time: "2026-12-30T12:00:00.000Z" },
    ];
    expect(nextFocusExam(events, NOW, ZONE)).toEqual({ days: 3, name: "Prueba de Física" });
    expect(nextFocusExam(events.slice(0, 1), NOW, ZONE)).toBeNull();
  });
});

describe("temas que entran en la prueba", () => {
  const topics = [
    { title: "La Guerra del Pacífico", category: "Historia" },
    { title: "Cálculo I", category: null },
    { title: "Pruebas de hipótesis", category: "Estadística" },
  ];

  it("los encuentra por el título o la materia", () => {
    expect(examTopics("Examen final de historia", topics)).toEqual([topics[0]]);
    expect(examTopics("Certamen CALCULO", topics)).toEqual([topics[1]]);
  });

  it("una prueba de otra materia no apura a este tema; una sin materia, sí", () => {
    expect(isExamAbout("Examen de Historia", [topics[0]])).toBe(true);
    expect(isExamAbout("Examen de Historia", [topics[1]])).toBe(false);
    expect(isExamAbout("Certamen 2", [topics[1]])).toBe(true);
    expect(isExamAbout(null, [topics[1]])).toBe(true);
  });

  it("no se guía por las palabras que tiene cualquier prueba", () => {
    expect(examTopics("Prueba final", topics)).toEqual([]);
    expect(examTopics(null, topics)).toEqual([]);
  });
});
