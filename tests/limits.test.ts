import { describe, expect, it } from "vitest";

import {
  aiUsage,
  isLimitMessage,
  isLow,
  limitMessage,
  lowUsageWarning,
  NOVA_DOWN_MESSAGE,
} from "@/lib/spark/limits";
import { NOVA_COOKIE, noteNovaReply } from "@/lib/spark/nova-status";

describe("respuestas de Nova por día", () => {
  it("sin cuenta hay menos, y nunca queda un número negativo", () => {
    expect(aiUsage(10, false)).toEqual({ left: 90, limit: 100, guest: false });
    expect(aiUsage(10, true)).toEqual({ left: 20, limit: 30, guest: true });
    expect(aiUsage(250, true).left).toBe(0);
  });

  it("avisa al acercarse y en la última, no en cada turno", () => {
    expect(lowUsageWarning(aiUsage(87, false))).toBeNull();
    expect(lowUsageWarning(aiUsage(88, false))).toContain("12");
    expect(lowUsageWarning(aiUsage(89, false))).toBeNull();
    expect(lowUsageWarning(aiUsage(99, false))).toContain("Termina la sesión");
    expect(isLow(aiUsage(18, true))).toBe(true);
    expect(isLow(aiUsage(17, true))).toBe(false);
  });

  it("al agotarse, a un invitado le propone crear una cuenta", () => {
    expect(limitMessage(aiUsage(30, true))).toContain("cuenta");
    expect(limitMessage(aiUsage(100, false))).toContain("Mañana");
    expect(isLimitMessage(limitMessage(aiUsage(30, true)))).toBe(true);
    expect(isLimitMessage("Nova está ocupada.")).toBe(false);
  });
});

describe("cuando Nova no puede contestar", () => {
  it("lo recuerda para proponer otra cosa, y lo olvida en cuanto contesta", () => {
    const remembered = () => document.cookie.includes(`${NOVA_COOKIE}=off`);
    noteNovaReply("Nova tiene mucha demanda.");
    expect(remembered()).toBe(false);
    noteNovaReply(NOVA_DOWN_MESSAGE);
    expect(remembered()).toBe(true);
    noteNovaReply("Escribe algo antes de enviar.");
    expect(remembered()).toBe(true);
    noteNovaReply(null);
    expect(remembered()).toBe(false);
  });
});
