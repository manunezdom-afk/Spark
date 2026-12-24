import { describe, expect, it } from "vitest";

import { row, rows } from "@/lib/supabase/read";

describe("lecturas", () => {
  it("un fallo no se confunde con «no hay nada»", () => {
    const failed = { data: null, error: { message: "sin conexión" } };
    expect(() => rows(failed)).toThrow("sin conexión");
    expect(() => row(failed)).toThrow("sin conexión");
  });

  it("vacío es vacío, y un id mal escrito es uno que no existe", () => {
    expect(rows({ data: null, error: null })).toEqual([]);
    expect(row({ data: null, error: null })).toBeNull();
    expect(row({ data: null, error: { message: "invalid input syntax", code: "22P02" } })).toBeNull();
  });
});
