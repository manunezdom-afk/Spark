import { describe, expect, it, vi } from "vitest";

import { createSession, getSession, getSessions } from "@/lib/spark/queries";
import { METHOD_ENGINES, sessionProblem } from "@/modules/spark/engines/catalog";
import type { LearningEngine, SparkLearningSession } from "@/modules/spark/types";

import { session } from "./helpers";

describe("sessionProblem", () => {
  const ask = (engine: string, topic_ids: string[] = ["t1"]) =>
    sessionProblem({ engine: engine as LearningEngine, topic_ids });

  it("cuida cuántos temas admite cada método", () => {
    expect(ask("socratic")).toBeNull();
    expect(ask("socratic", [])).toMatch(/Elige un tema/);
    expect(ask("contrast", ["t1", "t2"])).toBeNull();
    expect(ask("contrast", ["t1", "t2", "t3"])).toMatch(/Comparar admite como máximo 2 temas/);
    expect(ask("cloze", ["t1", "t2"])).toMatch(/Completar admite como máximo 1 tema\./);
    expect(ask("cloze", ["t1", "t1"])).toBeNull();
  });

  it("no abre como sesión una prueba, un método retirado ni uno que no existe", () => {
    for (const engine of ["test_alternativas", "devils_advocate", "bridge_builder", "roleplay", "otro"]) {
      expect(ask(engine)).toMatch(/Elige un método/);
    }
  });
});

/** Los métodos que la tabla de producción acepta por su nombre. */
const KNOWN = ["debugger", "devils_advocate", "bridge_builder", "roleplay", "socratic"];

/** Una tabla de sesiones que, como la de producción, no conoce los métodos nuevos. */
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
          if (!KNOWN.includes(row.engine)) {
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

describe("los métodos que la tabla no conoce", () => {
  it.each(METHOD_ENGINES.filter((engine) => !KNOWN.includes(engine)))(
    "%s se guarda con un nombre que la tabla acepta y se lee como lo que es",
    async (engine) => {
      const { db, stored } = oldDatabase();
      const created = await createSession(db, session("s1", { engine, status: "active" }));

      expect(stored[0].engine).toBe("socratic");
      for (const read of [created, await getSession(db, "s1"), (await getSessions(db, "user"))[0]]) {
        expect(read).toMatchObject({ engine, persona: null });
      }
    },
  );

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
