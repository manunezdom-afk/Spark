import { describe, expect, it } from "vitest";
import {
  activeMinutes,
  bucketByDay,
  computeStreak,
  longestStreak,
} from "@/lib/spark/stats";
import { dayEnd, dayKey as toYMD, daysUntil } from "@/lib/time/days";

const NOW = new Date("2026-05-14T15:00:00");

function daysAgo(n: number): string {
  const d = new Date(NOW);
  d.setDate(d.getDate() - n);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
}

describe("computeStreak", () => {
  it("devuelve 0 cuando no hay sesiones", () => {
    expect(computeStreak([], NOW)).toBe(0);
  });

  it("devuelve 0 cuando todas las sesiones son antiguas (>1 día sin actividad reciente)", () => {
    const sessions = [{ ended_at: daysAgo(5) }];
    expect(computeStreak(sessions, NOW)).toBe(0);
  });

  it("cuenta 1 cuando hay sesión solo hoy", () => {
    const sessions = [{ ended_at: daysAgo(0) }];
    expect(computeStreak(sessions, NOW)).toBe(1);
  });

  it("cuenta 2 cuando hay sesión ayer + anteayer (sin hoy)", () => {
    const sessions = [{ ended_at: daysAgo(1) }, { ended_at: daysAgo(2) }];
    expect(computeStreak(sessions, NOW)).toBe(2);
  });

  it("cuenta racha de 3 días consecutivos terminando hoy", () => {
    const sessions = [
      { ended_at: daysAgo(0) },
      { ended_at: daysAgo(1) },
      { ended_at: daysAgo(2) },
    ];
    expect(computeStreak(sessions, NOW)).toBe(3);
  });

  it("rompe la racha por gap de un día", () => {
    const sessions = [
      { ended_at: daysAgo(0) },
      { ended_at: daysAgo(1) },
      // gap day 2
      { ended_at: daysAgo(3) },
    ];
    expect(computeStreak(sessions, NOW)).toBe(2);
  });

  it("ignora sesiones sin ended_at", () => {
    const sessions = [
      { ended_at: null },
      { ended_at: daysAgo(0) },
    ];
    expect(computeStreak(sessions, NOW)).toBe(1);
  });

  it("colapsa múltiples sesiones en el mismo día como 1", () => {
    const sessions = [
      { ended_at: daysAgo(0) },
      { ended_at: daysAgo(0) },
      { ended_at: daysAgo(1) },
    ];
    expect(computeStreak(sessions, NOW)).toBe(2);
  });
});

describe("bucketByDay", () => {
  it("devuelve N elementos en orden cronológico, último = hoy", () => {
    const buckets = bucketByDay([], 7, NOW);
    expect(buckets.length).toBe(7);
    expect(buckets[6].date).toBe(toYMD(NOW));
  });

  it("agrupa correctamente sesiones por día", () => {
    const sessions = [
      { ended_at: daysAgo(0) },
      { ended_at: daysAgo(0) },
      { ended_at: daysAgo(2) },
    ];
    const buckets = bucketByDay(sessions, 7, NOW);
    expect(buckets.find((b) => b.date === toYMD(NOW))?.count).toBe(2);
    const d2 = new Date(NOW);
    d2.setDate(d2.getDate() - 2);
    expect(buckets.find((b) => b.date === toYMD(d2))?.count).toBe(1);
  });

  it("ignora sesiones sin ended_at sin romper", () => {
    const sessions = [{ ended_at: null }, { ended_at: daysAgo(0) }];
    const buckets = bucketByDay(sessions, 7, NOW);
    const total = buckets.reduce((sum, b) => sum + b.count, 0);
    expect(total).toBe(1);
  });
});

describe("activeMinutes", () => {
  const at = (time: string) => `2026-05-14T${time}:00.000Z`;

  it("sin turnos no suma nada", () => {
    expect(activeMinutes([])).toBe(0);
  });

  it("suma los ratos entre turnos, aunque lleguen desordenados", () => {
    expect(activeMinutes([at("10:05"), at("10:00"), at("10:08")])).toBe(8);
  });

  it("una pausa larga cuenta 10 minutos, no la noche entera", () => {
    expect(activeMinutes([at("01:00"), at("01:04"), at("13:00")])).toBe(14);
  });

  it("una prueba larga cuenta completa aunque tenga solo dos turnos", () => {
    expect(activeMinutes([at("10:00"), at("10:32")], "test")).toBe(32);
  });
});

describe("zona horaria", () => {
  // 23:30 del 13 y 21:30 del 14 en Santiago (UTC-4): en UTC ya son 14 y 15.
  const sessions = [
    { ended_at: "2026-05-14T03:30:00.000Z" },
    { ended_at: "2026-05-15T01:30:00.000Z" },
  ];
  const now = new Date("2026-05-15T02:00:00.000Z");

  it("la racha usa los días de la persona, no los del servidor", () => {
    expect(computeStreak(sessions, now, "America/Santiago")).toBe(2);
    expect(bucketByDay(sessions, 2, now, "America/Santiago")).toEqual([
      { date: "2026-05-13", count: 1 },
      { date: "2026-05-14", count: 1 },
    ]);
  });

  it("los días que faltan son de calendario: mañana temprano es 1, no 0", () => {
    const exam = new Date("2026-05-15T12:00:00.000Z");
    expect(daysUntil(exam, now, "America/Santiago")).toBe(1);
  });
});

describe("toYMD", () => {
  it("formatea con padding correcto", () => {
    const d = new Date(2026, 0, 5, 10, 0, 0); // 5 enero
    expect(toYMD(d)).toBe("2026-01-05");
  });
});

describe("dayEnd", () => {
  const end = (iso: string, timeZone: string) => dayEnd(new Date(iso), timeZone).toISOString();

  it("es la medianoche de la persona", () => {
    expect(end("2026-12-24T15:07:33Z", "America/Santiago")).toBe("2026-12-25T03:00:00.000Z");
    expect(end("2026-12-24T03:00:00Z", "America/Santiago")).toBe("2026-12-25T03:00:00.000Z");
    expect(end("2026-12-24T02:59:59Z", "America/Santiago")).toBe("2026-12-24T03:00:00.000Z");
    expect(end("2026-12-24T15:00:00Z", "Asia/Kathmandu")).toBe("2026-12-24T18:15:00.000Z");
    expect(end("2026-12-24T15:00:00Z", "UTC")).toBe("2026-12-25T00:00:00.000Z");
  });

  it("aguanta los días de 23 y 25 horas", () => {
    expect(end("2026-10-25T10:00:00Z", "Europe/Madrid")).toBe("2026-10-25T23:00:00.000Z");
    expect(end("2026-10-24T22:00:00Z", "Europe/Madrid")).toBe("2026-10-25T23:00:00.000Z");
    expect(end("2026-03-29T10:00:00Z", "Europe/Madrid")).toBe("2026-03-29T22:00:00.000Z");
  });
});

describe("longestStreak", () => {
  it("encuentra la racha más larga aunque no sea la última", () => {
    const days = [1, 0, 2, 1, 3, 0, 1, 1].map((count) => ({ count }));
    expect(longestStreak(days)).toBe(3);
    expect(longestStreak([])).toBe(0);
  });
});
