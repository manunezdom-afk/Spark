import { describe, expect, it } from "vitest";

import { blockCard, blockText } from "@/lib/spark/kairos-blocks";
import type { KairosBlock, KairosSnapshot } from "@/lib/spark/kairos-bridge";
import { planKairosSync, type LinkedTopic } from "@/lib/spark/kairos-sync";
import { fitMaterial } from "@/modules/spark/material";

const block = (patch: Partial<KairosBlock> & { type: string }): KairosBlock => ({
  id: "b",
  sessionId: "n",
  order: 1,
  ...patch,
});

describe("apuntes de Kairos", () => {
  it("lee todos los tipos de bloque que tienen contenido", () => {
    expect(blockText(block({ type: "titulo_2", text: "Mendel" }))).toBe("#### Mendel");
    expect(blockText(block({ type: "texto", body: "{f:Georgia}Los guisantes{/f} fueron clave." }))).toBe(
      "Los guisantes fueron clave.",
    );
    expect(blockText(block({ type: "lista", items: ["uno", "", "dos"] }))).toBe("- uno\n- dos");
    expect(blockText(block({ type: "definicion", term: "Alelo", definition: "Variante de un gen" }))).toBe(
      "**Definición — Alelo**: Variante de un gen",
    );
    expect(blockText(block({ type: "duda", question: "¿Por qué 3:1?" }))).toBe(
      "**Duda sin resolver**: ¿Por qué 3:1?",
    );
  });

  it("omite lo que no es material", () => {
    for (const type of ["divisor", "fecha", "tarea", "subpagina"]) {
      expect(blockText(block({ type, title: "Entregar informe" }))).toBe("");
    }
    expect(blockText(block({ type: "texto", body: "  " }))).toBe("");
  });

  it("arma tarjetas con lo que ya tiene pregunta y respuesta", () => {
    expect(blockCard(block({ type: "pregunta", prompt: "¿Qué es un gen?", expectedAnswer: "ADN" }))).toEqual({
      front: "¿Qué es un gen?",
      back: "ADN",
    });
    expect(blockCard(block({ type: "definicion", term: "Alelo", definition: "Variante" }))?.front).toBe(
      "Define: Alelo",
    );
    expect(blockCard(block({ type: "duda", question: "¿Por qué?" }))).toBeNull();
    expect(blockCard(block({ type: "texto", body: "Algo" }))).toBeNull();
  });
});

describe("fitMaterial", () => {
  it("deja enteros los textos cortos y recorta parejo los largos", () => {
    const [short, longA, longB] = fitMaterial(["corto", "a".repeat(500), "b".repeat(500)], 205);
    expect(short).toBe("corto");
    expect(longA.length).toBeGreaterThan(90);
    expect(Math.abs(longA.length - longB.length)).toBeLessThan(10);
  });
});

describe("planKairosSync", () => {
  const snapshot: KairosSnapshot = {
    subjects: [
      { id: "bio", name: "Biología" },
      { id: "his", name: "Historia", archived: true },
      { id: "demo", name: "Ejemplo", demo: true },
    ],
    sessions: [
      { id: "n1", subjectId: "bio", title: "Clase 1" },
      { id: "n2", subjectId: "bio", title: "Anexo", parentSessionId: "n1" },
    ],
  };
  const linked = (id: string, patch: Partial<LinkedTopic> = {}): LinkedTopic => ({
    id,
    kairos_subject_id: "bio",
    source_note_ids: ["n1"],
    is_archived: false,
    ...patch,
  });
  const plan = (topics: LinkedTopic[], trained: string[] = []) =>
    planKairosSync(snapshot, topics, new Set(trained));

  it("crea las materias nuevas y omite archivadas y ejemplos", () => {
    expect(plan([])?.create.map((c) => [c.subject.id, c.noteIds])).toEqual([["bio", ["n1"]]]);
  });

  it("no toca nada si los apuntes son los mismos", () => {
    expect(plan([linked("t")])).toEqual({ create: [], update: [], unlink: [], remove: [] });
  });

  it("sin lista de materias no borra nada", () => {
    expect(planKairosSync({ sessions: [] }, [linked("t")], new Set())).toBeNull();
  });

  it("archivar una materia en Kairos oculta el tema sin borrarlo, y vuelve al reactivarla", () => {
    expect(plan([linked("b"), linked("h", { kairos_subject_id: "his" })], ["h"])?.update).toEqual([
      { id: "h", patch: { is_archived: true } },
    ]);
    expect(plan([linked("b", { is_archived: true })])?.update).toEqual([
      { id: "b", patch: { is_archived: false } },
    ]);
  });

  it("un tema borrado en Spark no vuelve a aparecer", () => {
    expect(plan([linked("b", { is_archived: true, source_note_ids: [] })])).toEqual({
      create: [],
      update: [],
      unlink: [],
      remove: [],
    });
  });

  it("si la materia ya no existe, conserva el tema que tiene progreso", () => {
    const gone = [linked("b"), linked("x", { kairos_subject_id: "x" }), linked("y", { kairos_subject_id: "y" })];
    const result = plan(gone, ["x"]);
    expect(result?.unlink).toEqual(["x"]);
    expect(result?.remove).toEqual(["y"]);
  });

  it("quita las copias sin entrenar de una misma materia", () => {
    expect(plan([linked("a"), linked("b")], ["b"])?.remove).toEqual(["a"]);
    expect(plan([linked("a", { is_archived: true, source_note_ids: [] }), linked("b")])?.remove).toEqual([]);
  });
});
