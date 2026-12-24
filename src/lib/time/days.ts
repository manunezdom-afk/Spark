// Días de calendario en la zona horaria de la persona. El servidor vive en
// UTC: sin esto, a las 21:00 en Santiago ya sería «mañana» y se rompería la
// racha. Un día se representa como texto «AAAA-MM-DD».

/** Día de calendario de `date`. Sin zona, usa la del equipo que ejecuta. */
export function dayKey(date: Date, timeZone?: string): string {
  if (!timeZone) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  }
  return dayFormat(timeZone).format(date);
}

/** Crear un formato es caro y los listados comparan muchas fechas: uno por zona. */
const formats = new Map<string, Intl.DateTimeFormat>();
function dayFormat(timeZone: string): Intl.DateTimeFormat {
  const saved = formats.get(timeZone);
  if (saved) return saved;
  const format = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  formats.set(timeZone, format);
  return format;
}

/**
 * El instante en que termina el día de la persona. Lo que toca «hoy» toca
 * desde la mañana, no a la misma hora en que se repasó la vez anterior.
 */
export function dayEnd(now: Date, timeZone?: string): Date {
  const today = dayKey(now, timeZone);
  // Un día dura de 23 a 25 horas: se busca en saltos de 15 minutos, los que
  // separan a las zonas horarias.
  const step = 15 * 60_000;
  let from = Math.floor(now.getTime() / step);
  let to = from + 25 * 4;
  while (to - from > 1) {
    const middle = Math.floor((from + to) / 2);
    if (dayKey(new Date(middle * step), timeZone) === today) from = middle;
    else to = middle;
  }
  return new Date(to * step);
}

export function shiftDay(key: string, days: number): string {
  const date = new Date(`${key}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Días de calendario que faltan para `target`: 0 es hoy, 1 es mañana. */
export function daysUntil(target: Date, now: Date = new Date(), timeZone?: string): number {
  const from = Date.parse(`${dayKey(now, timeZone)}T12:00:00Z`);
  const to = Date.parse(`${dayKey(target, timeZone)}T12:00:00Z`);
  return Math.round((to - from) / 86_400_000);
}

/** Hora del día (0–23) en esa zona. */
export function hourIn(date: Date, timeZone?: string): number {
  if (!timeZone) return date.getHours();
  const hour = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    hourCycle: "h23",
  }).format(date);
  return Number(hour);
}

export function isTimeZone(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
