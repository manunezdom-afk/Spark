interface Result {
  data: unknown;
  error: { message: string; code?: string } | null;
}

/** El id no tiene forma de id: para quien pregunta, es uno que no existe. */
const INVALID_ID = "22P02";

/**
 * «No se pudo leer» no es «no hay nada». Confundirlos muestra Spark vacío a
 * quien tiene meses de progreso, o guarda encima de lo que no se pudo leer.
 */
export function assertRead(error: Result["error"]): void {
  if (error && error.code !== INVALID_ID) throw new Error(error.message || "No se pudo leer.");
}

/** Las filas de una consulta. */
export function rows<T>({ data, error }: Result): T[] {
  assertRead(error);
  return (data ?? []) as T[];
}

/** Filas que Supabase entrega como máximo en una consulta. */
const PAGE = 1000;

/** Todas las filas, aunque sean más de las que caben en una consulta. */
export async function allRows<T>(
  page: (from: number, to: number) => PromiseLike<Result>,
): Promise<T[]> {
  const all: T[] = [];
  for (;;) {
    const batch = rows<T>(await page(all.length, all.length + PAGE - 1));
    all.push(...batch);
    if (batch.length < PAGE) return all;
  }
}

/** Una fila pedida con `maybeSingle`, o null si no existe. */
export function row<T>({ data, error }: Result): T | null {
  assertRead(error);
  return (data ?? null) as T | null;
}
