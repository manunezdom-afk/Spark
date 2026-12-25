import { describe, expect, it } from "vitest";

import {
  answerRun,
  checkAnswer,
  clozeFeedback,
  dropFromRun,
  firstLetters,
  makeBlanks,
  missingLabel,
  readRun,
  runIdeas,
  startRun,
} from "@/lib/spark/cloze";

/** La frase tal como se ve antes de responder. */
const covered = (idea: string, title = "Tema") => {
  const [blank] = makeBlanks([idea], title);
  return blank?.pieces.map((p) => (p.hidden ? "___" : p.text)).join("");
};

describe("qué se tapa", () => {
  it("si la frase define algo, su nombre", () => {
    expect(covered("Metafase: los cromosomas se alinean en el ecuador.")).toBe(
      "___: los cromosomas se alinean en el ecuador.",
    );
    expect(covered("El dolo es la intención de cometer el hecho.")).toBe(
      "El ___ es la intención de cometer el hecho.",
    );
  });

  it("si no, lo que más dice: una fecha, un nombre o un concepto", () => {
    expect(covered("El Código Penal chileno es de 1874.")).toBe("El Código Penal chileno es de ___.");
    expect(covered("La fase luminosa ocurre en los tilacoides y produce ATP.")).toBe(
      "La fase luminosa ocurre en los ___ y produce ATP.",
    );
    expect(covered("En caída libre cae a 9,8 metros.")).toBe("En caída libre cae a ___ metros.");
    expect(covered("Entonces Carlos V deja el trono.")).toBe("Entonces ___ deja el trono.");
  });

  it("nunca el nombre del tema ni palabras que no dicen nada", () => {
    expect(covered("La mitosis es la división de una célula.", "La mitosis")).toBe(
      "La mitosis es la ___ de una célula.",
    );
    expect(covered("Ventajas: el modelo es simple.")).toBe("Ventajas: el ___ es simple.");
    expect(covered("La primera etapa principal es la oral.")).toBe("La primera etapa principal es la ___.");
    expect(covered("Baja aproximadamente un 70 % en un día.")).toBe("Baja aproximadamente un ___ % en un día.");
  });

  it("tapa también las repeticiones y el plural: si no, la respuesta queda a la vista", () => {
    expect(covered("En la anafase las cromátidas se separan y cada cromátida va a un polo.")).toBe(
      "En la anafase las ___ se separan y cada ___ va a un polo.",
    );
  });

  it("no pregunta dos veces seguidas lo mismo", () => {
    const answers = makeBlanks(
      ["La aceleración es el cambio de velocidad.", "En un MRU la velocidad es constante y la aceleración es cero."],
      "Cinemática",
    ).map((b) => b.answer);
    expect(answers).toEqual(["aceleración", "MRU"]);
  });

  it("deja fuera las frases en las que no queda nada que mirar", () => {
    expect(makeBlanks(["Es de 1874."], "Tema")).toEqual([]);
    expect(makeBlanks(["Todo es así y no más."], "Tema")).toEqual([]);
  });
});

describe("lo que se escribe", () => {
  it("no importan mayúsculas, tildes, artículo ni plural", () => {
    for (const typed of ["cromátidas", "CROMATIDA", "las cromátidas", " cromatidas. "]) {
      expect(checkAnswer(typed, "cromátidas")).toBe("right");
    }
    expect(checkAnswer("fase", "fases")).toBe("right");
    expect(checkAnswer("luces", "luz")).toBe("right");
  });

  it("acepta las otras formas de decirlo", () => {
    for (const typed of ["ATP", "adenosin trifosfato", "Adenosín trifosfato (ATP)"]) {
      expect(checkAnswer(typed, "Adenosín trifosfato (ATP)")).toBe("right");
    }
    expect(checkAnswer("Rodríguez", "Manuel Rodríguez")).toBe("right");
    expect(checkAnswer("sustitutos", "Bienes sustitutos")).toBe("right");
    expect(checkAnswer("Reconquista", "Reconquista (1814-1817)")).toBe("right");
    expect(checkAnswer("1814", "Reconquista (1814-1817)")).toBe("wrong");
  });

  it("lee los números como se escriban, y uno parecido no vale", () => {
    expect(checkAnswer("en 1810", "1810")).toBe("right");
    expect(checkAnswer("6000", "6.000")).toBe("right");
    expect(checkAnswer("9.8", "9,8")).toBe("right");
    expect(checkAnswer("70%", "70")).toBe("right");
    expect(checkAnswer("1811", "1810")).toBe("wrong");
  });

  it("una letra de diferencia avisa que estuvo cerca, sin darla por buena", () => {
    expect(checkAnswer("citocinecis", "citocinesis")).toBe("close");
    expect(checkAnswer("nitrito", "nitrato")).toBe("close");
    expect(checkAnswer("glucosa", "clorofila")).toBe("wrong");
    expect(checkAnswer("  ", "clorofila")).toBe("wrong");
  });

  it("dice qué clase de respuesta falta y cómo empieza", () => {
    expect([missingLabel("1810"), firstLetters("1810")]).toEqual(["Falta un número", "18…"]);
    expect([missingLabel("dolo"), firstLetters("dolo")]).toEqual(["Falta una palabra", "do…"]);
    expect([missingLabel("Director Supremo"), firstLetters("Director Supremo")]).toEqual([
      "Faltan 2 palabras",
      "D… S…",
    ]);
    expect(missingLabel("Reconquista (1814-1817)")).toBe("Falta una palabra");
    expect(firstLetters("ATP")).toBe("A…");
  });
});

describe("la vuelta", () => {
  const blanks = makeBlanks(
    ["Metafase: se alinean en el ecuador.", "Anafase: se separan hacia los polos.", "Telofase: se forman dos núcleos."],
    "La mitosis",
  );

  it("lo que no sale vuelve al final, y la nota es lo que salió a la primera", () => {
    let run = startRun(3);
    run = answerRun(run, false);
    expect(run.queue).toEqual([1, 2, 0]);
    run = answerRun(answerRun(run, true), true);
    expect(run.queue).toEqual([0]);
    run = answerRun(run, true);
    expect(run.queue).toEqual([]);
    expect(runIdeas(run, blanks).map((i) => i.remembered)).toEqual([false, true, true]);
  });

  it("una frase que se quita no cuenta", () => {
    const run = answerRun(answerRun(dropFromRun(startRun(3)), true), true);
    expect(runIdeas(run, blanks).map((i) => i.text)).toEqual(blanks.slice(1).map((b) => b.idea));
    const failed = answerRun(answerRun(answerRun(startRun(3), false), true), true);
    expect(runIdeas(dropFromRun(failed), blanks)).toHaveLength(2);
  });

  it("al recargar sigue donde iba, salvo que cambien los apuntes", () => {
    const run = answerRun(startRun(3), true);
    expect(readRun(JSON.stringify(run), 3)).toEqual(run);
    expect(readRun(JSON.stringify(run), 4)).toBeNull();
    for (const broken of ["", "null", "{", '{"total":3}', '{"total":3,"first":{},"queue":[9]}']) {
      expect(readRun(broken, 3)).toBeNull();
    }
  });

  it("cuenta cómo fue, en singular cuando costó una", () => {
    const ideas = (...marks: boolean[]) => marks.map((remembered, i) => ({ text: `idea ${i}`, remembered }));
    expect(clozeFeedback(ideas(true, true, true))).toMatch(/las 3 frases a la primera/);
    expect(clozeFeedback(ideas(true, true, false))).toMatch(/2 de 3 frases a la primera\. La que costó ya es una tarjeta/);
    expect(clozeFeedback(ideas(false, false))).toMatch(/no salió ninguna.*Las 2 que costaron ya son tarjetas/);
  });
});
