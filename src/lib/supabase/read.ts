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

/** Una fila pedida con `maybeSingle`, o null si no existe. */
export function row<T>({ data, error }: Result): T | null {
  assertRead(error);
  return (data ?? null) as T | null;
}
