import { noteNovaReply } from "@/lib/spark/nova-status";

/**
 * Llama a una ruta propia con JSON. Cualquier fallo sale como un mensaje que
 * se puede mostrar tal cual.
 */
export async function sendJson<T>(
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  url: string,
  body?: unknown,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      ...(body !== undefined && {
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
  } catch {
    throw new Error("Sin conexión. Revisa tu internet e intenta de nuevo.");
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) {
    const message = data?.error ?? "Algo falló. Intenta de nuevo.";
    noteNovaReply(message);
    throw new Error(message);
  }
  return data;
}

export const postJson = <T>(url: string, body: unknown) => sendJson<T>("POST", url, body);

/** El mensaje de un error que viene de `sendJson`. */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Algo falló. Intenta de nuevo.";
}
