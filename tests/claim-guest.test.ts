import { beforeEach, describe, expect, it, vi } from "vitest";

import { claimGuestProgress } from "@/lib/spark/claim-guest";

type Row = { id: string; user_id: string };

const state = vi.hoisted(() => ({
  users: {} as Record<string, { id: string; is_anonymous: boolean }>,
  tables: {} as Record<string, Row[]>,
  cleaned: [] as string[],
}));

/** Lo mínimo de Supabase que usa el traspaso: leer y cambiar de dueño por `eq`. */
vi.mock("@/lib/supabase/server", () => ({
  getSupabaseServiceClient: () => ({
    auth: { getUser: async (token: string) => ({ data: { user: state.users[token] ?? null } }) },
    from: (table: string) => {
      const rows = (state.tables[table] ??= []);
      let patch: Partial<Row> | null = null;
      let matches = rows;
      const query = {
        update: (value: Partial<Row>) => ((patch = value), query),
        select: () => query,
        eq: (column: keyof Row, value: string) => {
          matches = matches.filter((r) => r[column] === value);
          return query;
        },
        maybeSingle: async () => ({ data: matches[0] ?? null, error: null }),
        then: (resolve: (r: { data: Row[]; error: null }) => void) => {
          if (patch) matches.forEach((r) => Object.assign(r, patch));
          resolve({ data: matches, error: null });
        },
      };
      return query;
    },
  }),
}));

vi.mock("@/lib/spark/seed-demo", () => ({
  clearDemoData: async (_db: unknown, userId: string) => void state.cleaned.push(userId),
}));

const owners = (table: string) => (state.tables[table] ?? []).map((r) => r.user_id);

beforeEach(() => {
  state.users = {
    invitado: { id: "guest", is_anonymous: true },
    cuenta: { id: "other", is_anonymous: false },
  };
  state.tables = {
    spark_topics: [
      { id: "t1", user_id: "guest" },
      { id: "t2", user_id: "ajeno" },
    ],
    spark_flashcards: [{ id: "f1", user_id: "guest" }],
    spark_user_context: [{ id: "p1", user_id: "guest" }],
  };
  state.cleaned = [];
});

describe("claimGuestProgress", () => {
  it("pasa lo del invitado a la cuenta y no toca lo de nadie más", async () => {
    await expect(claimGuestProgress("invitado", "yo")).resolves.toBe(true);
    expect(owners("spark_topics")).toEqual(["yo", "ajeno"]);
    expect(owners("spark_flashcards")).toEqual(["yo"]);
    expect(owners("spark_user_context")).toEqual(["yo"]);
    expect(state.cleaned).toEqual(["guest"]);
  });

  it("si la cuenta ya tiene perfil, conserva el suyo", async () => {
    state.tables.spark_user_context.push({ id: "p2", user_id: "yo" });
    await claimGuestProgress("invitado", "yo");
    expect(owners("spark_user_context")).toEqual(["guest", "yo"]);
  });

  it("no mueve nada con el pase de una cuenta normal, uno inválido o el propio", async () => {
    await expect(claimGuestProgress("cuenta", "yo")).resolves.toBe(false);
    await expect(claimGuestProgress("inventado", "yo")).resolves.toBe(false);
    await expect(claimGuestProgress("invitado", "guest")).resolves.toBe(false);
    expect(owners("spark_topics")).toEqual(["guest", "ajeno"]);
  });
});
