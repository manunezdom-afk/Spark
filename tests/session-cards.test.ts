import { describe, expect, it } from "vitest";

import { insertFlashcards } from "@/lib/spark/queries";

interface Saved {
  id: string;
  front: string;
  is_archived: boolean;
}

/** Lo justo de Supabase para ver qué se guarda y qué se cambia. */
function database(saved: Saved[]) {
  const log = { inserted: [] as { front: string }[], updated: [] as { ids: string[]; patch: Record<string, unknown> }[] };
  const from = () => {
    let onlyActive = false;
    let patch: Record<string, unknown> | null = null;
    const query = {
      select: () => query,
      order: () => query,
      eq: (column: string) => {
        if (column === "is_archived") onlyActive = true;
        return query;
      },
      range: async () => ({ data: saved.filter((c) => !onlyActive || !c.is_archived), error: null }),
      update: (value: Record<string, unknown>) => {
        patch = value;
        return query;
      },
      in: async (_column: string, ids: string[]) => {
        if (patch) log.updated.push({ ids, patch });
        return { error: null };
      },
      insert: async (cards: { front: string }[]) => {
        log.inserted.push(...cards);
        return { error: null };
      },
    };
    return query;
  };
  return { db: { from } as unknown as Parameters<typeof insertFlashcards>[0], log };
}

const card = (front: string) => ({ front, back: "Eso", topic_id: "t", session_id: "hoy" });
const SAVED: Saved[] = [
  { id: "1", front: "¿Qué es la mitosis?", is_archived: false },
  { id: "2", front: "La que quitó", is_archived: true },
  { id: "3", front: "Otra del mazo", is_archived: false },
];

describe("insertFlashcards", () => {
  it("lo que se escapó en la sesión vuelve a hoy, aunque la tarjeta ya existiera", async () => {
    const { db, log } = database(SAVED);
    const cards = [card(" ¿qué es la Mitosis? "), card("La que quitó"), card("Nueva"), card("nueva")];
    expect(await insertFlashcards(db, "yo", cards, { missedIn: "hoy" })).toBe(1);
    expect(log.inserted.map((c) => c.front)).toEqual(["Nueva"]);
    expect(log.updated).toHaveLength(1);
    expect(log.updated[0].ids).toEqual(["1"]);
    expect(log.updated[0].patch.session_id).toBe("hoy");
    expect(Date.parse(String(log.updated[0].patch.next_review_at))).toBeLessThanOrEqual(Date.now());
  });

  it("al importar o agregar, las repetidas se dejan como están", async () => {
    const imported = database(SAVED);
    expect(await insertFlashcards(imported.db, "yo", [card("¿Qué es la mitosis?"), card("La que quitó")])).toBe(0);
    expect(imported.log).toEqual({ inserted: [], updated: [] });

    // Escrita a mano, una que se había quitado sí vuelve.
    const byHand = database(SAVED);
    expect(await insertFlashcards(byHand.db, "yo", [card("La que quitó")], { byHand: true })).toBe(1);
  });
});
