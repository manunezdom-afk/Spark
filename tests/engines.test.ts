import { describe, expect, it, vi } from "vitest";

import { createSession, getSession, getSessions } from "@/lib/spark/queries";
import { sessionProblem } from "@/modules/spark/engines/catalog";
import type { LearningEngine, SparkLearningSession } from "@/modules/spark/types";

import { session } from "./helpers";

describe("sessionProblem", () => {
  const ask = (engine: string, topic_ids: string[] = ["t1"], persona?: string) =>
    sessionProblem({ engine: engine as LearningEngine, topic_ids, persona });

  it("pide un personaje para Caso real", () => {
    expect(ask("roleplay")).toMatch(/personaje/);
    expect(ask("roleplay", ["t1"], "  ")).toMatch(/personaje/);
    expect(ask("roleplay", ["t1"], "Inversionista escéptica")).toBeNull();
  });

  it("cuida cuántos temas admite cada método", () => {
    expect(ask("bridge_builder")).toMatch(/al menos 2 temas/);
    expect(ask("bridge_builder", ["t1", "t1"])).toMatch(/al menos 2 temas/);
    expect(ask("devils_advocate", ["t1", "t2"])).toMatch(/como máximo 1 tema/);
    expect(ask("socratic", [])).toMatch(/Elige un tema/);
    expect(ask("socratic")).toBeNull();
  });

  it("no abre como sesión una prueba ni un método que no existe", () => {
    expect(ask("test_alternativas")).toMatch(/Elige un método/);
    expect(ask("otro")).toMatch(/Elige un método/);
  });
});

/** Una tabla de sesiones que, como la de producción, no conoce Método Feynman. */
function oldDatabase() {
  const stored: SparkLearningSession[] = [];
  const query = {
    select: () => query,
    eq: () => query,
    order: () => Promise.resolve({ data: stored, error: null }),
    maybeSingle: () => Promise.resolve({ data: stored[0] ?? null, error: null }),
    insert: (row: SparkLearningSession) => ({
      select: () => ({
        single: async () => {
          if (row.engine === "feynman") {
            return { data: null, error: { code: "23514", message: "violates check constraint" } };
          }
          stored.push({ ...row });
          return { data: { ...row }, error: null };
        },
      }),
    }),
  };
  const db = { from: () => query } as unknown as Parameters<typeof createSession>[0];
  return { db, stored };
}

describe("Método Feynman sin su migración", () => {
  it("se guarda con un nombre que la tabla acepta y se lee como Feynman", async () => {
    const { db, stored } = oldDatabase();
    const created = await createSession(db, session("s1", { engine: "feynman", status: "active" }));

    expect(stored[0].engine).toBe("socratic");
    for (const read of [created, await getSession(db, "s1"), (await getSessions(db, "user"))[0]]) {
      expect(read).toMatchObject({ engine: "feynman", persona: null });
    }
  });

  it("no toca las demás sesiones ni esconde otros errores", async () => {
    const { db } = oldDatabase();
    await createSession(db, session("s1", { engine: "socratic" }));
    expect((await getSession(db, "s1"))?.engine).toBe("socratic");

    const failing = {
      from: () => ({
        insert: () => ({
          select: () => ({
            single: vi.fn(async () => ({ data: null, error: { code: "23514", message: "status" } })),
          }),
        }),
      }),
    } as unknown as Parameters<typeof createSession>[0];
    await expect(createSession(failing, session("s2"))).rejects.toThrow("status");
  });
});
