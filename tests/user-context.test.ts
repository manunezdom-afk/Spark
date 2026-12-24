import { describe, expect, it } from "vitest";

import {
  emptyUserContext,
  nearestDeadline,
  nextOwnDeadline,
  profileDraft,
  readProfilePatch,
  upcomingDates,
} from "@/lib/spark/user-context";

const NOW = new Date("2026-06-10T15:00:00Z");
const TZ = "America/Santiago";
const date = (name: string, deadline?: string) => ({ name, type: "", deadline });

describe("fechas importantes", () => {
  it("quita las que ya pasaron y conserva la de hoy y las que no tienen día", () => {
    const dates = [date("Ayer", "2026-06-09"), date("Hoy", "2026-06-10"), date("Sin día")];
    expect(upcomingDates(dates, NOW, TZ).map((d) => d.name)).toEqual(["Hoy", "Sin día"]);
  });

  it("encuentra la más cercana y cuenta los días que faltan", () => {
    const dates = [date("Final", "2026-06-20"), date("Parcial", "2026-06-12"), date("Vieja", "2026-01-01")];
    expect(nextOwnDeadline(dates, NOW, TZ)).toEqual({ days: 2, name: "Parcial" });
    expect(nextOwnDeadline([date("Sin día")], NOW, TZ)).toBeNull();
  });

  it("de noche en Chile sigue siendo el mismo día aunque en UTC sea mañana", () => {
    const night = new Date("2026-06-11T02:30:00Z");
    expect(nextOwnDeadline([date("Parcial", "2026-06-10")], night, TZ)?.days).toBe(0);
  });

  it("elige la que llega antes entre las propias y las de Focus", () => {
    expect(nearestDeadline({ days: 5, name: "Parcial" }, { days: 1, name: null })).toEqual({ days: 1, name: null });
    expect(nearestDeadline(null, { days: 3, name: "Control" })).toEqual({ days: 3, name: "Control" });
    expect(nearestDeadline(null, null)).toBeNull();
  });
});

describe("readProfilePatch", () => {
  it("rechaza lo que no es un objeto", () => {
    expect(readProfilePatch(null)).toBeNull();
    expect(readProfilePatch([])).toBeNull();
    expect(readProfilePatch("hola")).toBeNull();
  });

  it("no toca los campos que no vienen", () => {
    expect(readProfilePatch({ career: "  Derecho " })).toEqual({ career: "Derecho" });
    expect(readProfilePatch({})).toEqual({});
  });

  it("descarta fechas vacías, días mal escritos y campos desconocidos", () => {
    expect(
      readProfilePatch({
        user_id: "otro",
        active_projects: [
          { name: "", deadline: "" },
          { name: "Parcial", deadline: "2026-07-01" },
          { name: "Entrega", deadline: "mañana" },
          null,
        ],
      }),
    ).toEqual({
      active_projects: [
        { name: "Parcial", type: "", deadline: "2026-07-01" },
        { name: "Entrega", type: "" },
      ],
    });
  });

  it("solo acepta estilos de aprendizaje conocidos", () => {
    expect(readProfilePatch({ learning_style: "visual" })).toEqual({ learning_style: "visual" });
    expect(readProfilePatch({ learning_style: "otro" })).toEqual({ learning_style: null });
  });
});

describe("profileDraft", () => {
  it("junta el rol y las metas antiguas sin perder nada", () => {
    const draft = profileDraft({
      ...emptyUserContext("u1"),
      career: "Medicina",
      user_role: "ayudante",
      custom_context: "Prefiero ejemplos clínicos.",
      personal_goals: [{ goal: "Aprobar Anatomía", category: "" }],
    });
    expect(draft.career).toBe("Medicina, ayudante");
    expect(draft.custom_context).toBe("Prefiero ejemplos clínicos.\nAprobar Anatomía");
  });

  it("empieza en blanco sin perfil", () => {
    expect(profileDraft(null)).toEqual({ career: "", learning_style: null, custom_context: "" });
  });
});
