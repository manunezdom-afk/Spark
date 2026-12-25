// Client-side helper that consumes a Spark SSE response and dispatches events.

import { noteNovaReply } from "@/lib/spark/nova-status";

export type SSEHandlers = {
  /** Todos los turnos guardados: la pantalla iba atrasada. */
  turns?: (data: unknown) => void;
  "user-turn"?: (data: unknown) => void;
  "text-delta"?: (data: { chunk: string }) => void;
  payload?: (data: unknown) => void;
  warning?: (data: { message: string }) => void;
  done?: (data: { turn: unknown }) => void;
  error?: (data: { message: string }) => void;
};

const OFFLINE = "Sin conexión. Revisa tu internet e intenta de nuevo.";

export async function postSSE(
  url: string,
  body: unknown,
  handlers: SSEHandlers,
  signal?: AbortSignal
): Promise<void> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "text/event-stream" },
      body: JSON.stringify(body),
      signal,
    });
  } catch {
    if (!signal?.aborted) handlers.error?.({ message: OFFLINE });
    return;
  }

  if (!response.ok) {
    const parsed = (await response.json().catch(() => null)) as { error?: string } | null;
    handlers.error?.({ message: parsed?.error ?? "Algo falló de nuestro lado. Intenta de nuevo." });
    return;
  }

  if (!response.body) {
    handlers.error?.({ message: "La respuesta llegó vacía. Intenta de nuevo." });
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  // If the user aborts (component unmount), the read throws AbortError —
  // that's expected, not a failure to surface. Same goes for navigation.
  const userAborted = () => signal?.aborted === true;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let idx: number;
      while ((idx = buffer.indexOf("\n\n")) !== -1) {
        const rawEvent = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        dispatchEvent(rawEvent, handlers);
      }
    }
    // Tail flush: only dispatch the remaining buffer if it actually
    // contains an event header. A bare data fragment without `event:` is
    // an interrupted event — pretend it never happened.
    if (buffer.includes("event:")) dispatchEvent(buffer, handlers);
  } catch {
    if (userAborted()) return;
    handlers.error?.({ message: "Se cortó la conexión mientras Nova respondía." });
  }
}

function dispatchEvent(raw: string, handlers: SSEHandlers) {
  const lines = raw.split("\n");
  let event = "";
  let data = "";
  for (const line of lines) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data += line.slice(5).trim();
  }
  if (!event) return;
  let parsed: unknown = data;
  try {
    parsed = JSON.parse(data);
  } catch {
    /* keep raw */
  }
  if (event === "done") noteNovaReply(null);
  if (event === "error") noteNovaReply((parsed as { message?: string })?.message ?? "");
  const handler = handlers[event as keyof SSEHandlers];
  // @ts-expect-error dynamic dispatch
  handler?.(parsed);
}
