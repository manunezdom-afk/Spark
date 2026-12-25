import { describe, expect, it } from "vitest";
import {
  buildHuntReport,
  gradeHunt,
  locateErrors,
  parseHuntReport,
  splitSentences,
} from "@/modules/spark/hunt";
import type { DebuggerError } from "@/modules/spark/types";

const TEXT =
  "La fotosíntesis ocurre en los cloroplastos. La fase luminosa ocurre de noche y libera oxígeno. " +
  "El ciclo de Calvin fija carbono. La planta respira solo de día, según J. Ingenhousz. Todo depende de la luz.";
const sentences = splitSentences(TEXT);

const error = (over: Partial<DebuggerError>): DebuggerError => ({
  id: 1,
  position_hint: "",
  correct_version: "",
  explanation: "",
  ...over,
});

describe("splitSentences", () => {
  it("separa oraciones sin cortar iniciales ni decimales", () => {
    expect(sentences).toHaveLength(5);
    expect(sentences[3]).toBe("La planta respira solo de día, según J. Ingenhousz.");
    expect(splitSentences("Sube 3.5 grados. ¿Por qué? «Nadie sabe.» Fin")).toEqual([
      "Sube 3.5 grados.",
      "¿Por qué?",
      "«Nadie sabe.»",
      "Fin",
    ]);
  });

  it("una letra al final de la oración no es una inicial", () => {
    expect(splitSentences("El ADN se copia en la fase S. La mitosis viene después. Lo describió W. Flemming.")).toEqual([
      "El ADN se copia en la fase S.",
      "La mitosis viene después.",
      "Lo describió W. Flemming.",
    ]);
  });
});

describe("locateErrors", () => {
  it("prefiere la cita literal aunque el índice esté mal contado", () => {
    expect(
      locateErrors(sentences, [error({ position_hint: "la fase luminosa ocurre de noche", sentence_index: 3 })]),
    ).toEqual([1]);
  });

  it("aproxima cuando la cita no es literal y usa el índice al final", () => {
    expect(
      locateErrors(sentences, [
        error({ position_hint: "planta respira solo en el día" }),
        error({ id: 2, position_hint: "x", sentence_index: 4 }),
        error({ id: 3, position_hint: "nada que ver" }),
      ]),
    ).toEqual([3, 4, null]);
  });

  it("una aproximación no le quita el lugar a una cita exacta", () => {
    expect(
      locateErrors(sentences, [
        error({ position_hint: "libera oxígeno luminosa fase" }),
        error({ id: 2, position_hint: "La fase luminosa ocurre de noche" }),
      ])[1],
    ).toBe(1);
  });
});

describe("revisión del usuario", () => {
  const marks = [
    { sentence: 1, reason: "ocurre de día — necesita luz" },
    { sentence: 2, reason: "" },
  ];

  it("se puede enviar y recuperar tal cual al recargar", () => {
    expect(parseHuntReport(buildHuntReport(sentences, marks), sentences)).toEqual(marks);
  });

  it("entiende las revisiones guardadas con el formato anterior", () => {
    const legacy = 'Reporte de inspección.\n\n• Marqué: "La fase luminosa ocurre de…" — por la luz';
    expect(parseHuntReport(legacy, sentences)).toEqual([{ sentence: 1, reason: "por la luz" }]);
  });

  it("cuenta aciertos, faltantes y falsas alarmas", () => {
    const errors = [
      error({ position_hint: "La fase luminosa ocurre de noche" }),
      error({ id: 2, position_hint: "La planta respira solo de día" }),
    ];
    const result = gradeHunt(sentences, errors, marks);
    expect(result).toMatchObject({ caught: 1, missed: 1, falseAlarms: 1, found: [true, false] });
    expect(result.sentences).toEqual(["clean", "caught", "false_alarm", "missed", "clean"]);
  });

  it("enviar sin marcas es válido", () => {
    expect(parseHuntReport(buildHuntReport(sentences, []), sentences)).toEqual([]);
  });
});
