/** «hace 5 min», «hace 2 días» o la fecha corta si pasó más de una semana. */
export function formatRelativeTime(iso: string, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "hace un momento";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} ${hours === 1 ? "hora" : "horas"}`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `hace ${days} ${days === 1 ? "día" : "días"}`;
  return formatDay(iso);
}

/** Días que faltan, dentro de una frase: «hoy», «mañana» o «en 5 días». */
export function formatDaysAhead(days: number): string {
  if (days <= 0) return "hoy";
  return days === 1 ? "mañana" : `en ${days} días`;
}

/** «18 dic», en el calendario de la persona. */
export function formatDay(iso: string, timeZone?: string): string {
  return new Date(iso).toLocaleDateString("es", { day: "numeric", month: "short", timeZone });
}
