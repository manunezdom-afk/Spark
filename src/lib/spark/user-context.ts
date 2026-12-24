import { dayKey, daysUntil } from "@/lib/time/days";

import type { ActiveProject, LearningStyle, SparkUserContext } from "@/modules/spark/types";

/** Perfil vacío para quien todavía no completó sus datos. */
export function emptyUserContext(userId: string): SparkUserContext {
  const now = new Date().toISOString();
  return {
    id: "",
    user_id: userId,
    career: null,
    user_role: null,
    active_projects: [],
    personal_goals: [],
    learning_style: null,
    custom_context: null,
    created_at: now,
    updated_at: now,
  };
}

// ── Fechas importantes ───────────────────────────────────────

/** Una prueba o entrega que se acerca. */
export interface Deadline {
  /** Días de calendario que faltan: 0 es hoy. */
  days: number;
  /** Null si viene del calendario de Focus: de ahí solo se lee la fecha. */
  name: string | null;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Las fechas que siguen vigentes: las que no pasaron y las que no tienen día. */
export function upcomingDates(
  dates: ActiveProject[],
  now: Date = new Date(),
  timeZone?: string,
): ActiveProject[] {
  const today = dayKey(now, timeZone);
  return dates.filter(({ deadline }) => !deadline || !ISO_DAY.test(deadline) || deadline >= today);
}

/** La fecha más cercana de las que anotó la persona. */
export function nextOwnDeadline(
  dates: ActiveProject[],
  now: Date = new Date(),
  timeZone?: string,
): Deadline | null {
  const [first] = upcomingDates(dates, now, timeZone)
    .filter((d) => d.deadline && ISO_DAY.test(d.deadline))
    .sort((a, b) => a.deadline!.localeCompare(b.deadline!));
  if (!first) return null;
  // Al mediodía UTC cae en ese mismo día en cualquier zona de América y Europa.
  const day = new Date(`${first.deadline}T12:00:00Z`);
  return { days: daysUntil(day, now, timeZone), name: first.name.trim() || null };
}

/** La que llega antes. */
export function nearestDeadline(...options: (Deadline | null)[]): Deadline | null {
  return options
    .filter((d): d is Deadline => d !== null)
    .reduce<Deadline | null>((best, d) => (best && best.days <= d.days ? best : d), null);
}

// ── Lo que se puede guardar ──────────────────────────────────

export type ProfilePatch = Partial<
  Pick<
    SparkUserContext,
    "career" | "user_role" | "learning_style" | "custom_context" | "active_projects" | "personal_goals"
  >
>;

const LEARNING_STYLES: LearningStyle[] = ["visual", "auditory", "reading_writing", "kinesthetic"];
const MAX_DATES = 12;

function text(value: unknown, max: number): string | null {
  return typeof value === "string" ? value.trim().slice(0, max) || null : null;
}

/** Deja solo los campos conocidos y bien formados. Lo que no viene no se toca. */
export function readProfilePatch(raw: unknown): ProfilePatch | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const body = raw as Record<string, unknown>;
  const patch: ProfilePatch = {};
  if ("career" in body) patch.career = text(body.career, 160);
  if ("user_role" in body) patch.user_role = text(body.user_role, 160);
  if ("custom_context" in body) patch.custom_context = text(body.custom_context, 2000);
  if ("learning_style" in body) {
    patch.learning_style = LEARNING_STYLES.find((s) => s === body.learning_style) ?? null;
  }
  if (Array.isArray(body.active_projects)) {
    patch.active_projects = body.active_projects
      .flatMap((item: unknown): ActiveProject[] => {
        const row = (typeof item === "object" && item !== null ? item : {}) as Record<string, unknown>;
        const name = text(row.name, 120);
        const deadline = text(row.deadline, 10);
        if (!name && !deadline) return [];
        return [
          {
            name: name ?? "",
            type: text(row.type, 60) ?? "",
            ...(deadline && ISO_DAY.test(deadline) && { deadline }),
          },
        ];
      })
      .slice(0, MAX_DATES);
  }
  if (Array.isArray(body.personal_goals)) {
    patch.personal_goals = body.personal_goals.flatMap((item: unknown) => {
      const row = (typeof item === "object" && item !== null ? item : {}) as Record<string, unknown>;
      const goal = text(row.goal, 200);
      return goal ? [{ goal, category: text(row.category, 60) ?? "" }] : [];
    });
  }
  return patch;
}

/**
 * El perfil como se edita: lo que antes estaba repartido en rol y metas se
 * junta en un solo lugar, sin perder nada de lo que ya se había escrito.
 */
export function profileDraft(profile: SparkUserContext | null) {
  return {
    career: [profile?.career, profile?.user_role].filter(Boolean).join(", "),
    learning_style: profile?.learning_style ?? null,
    custom_context: [profile?.custom_context, ...(profile?.personal_goals ?? []).map((g) => g.goal)]
      .filter(Boolean)
      .join("\n"),
  };
}

export type ProfileDraft = ReturnType<typeof profileDraft>;
