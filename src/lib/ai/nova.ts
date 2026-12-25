// Punto único de contacto con la IA: la misma que usa Focus (OpenAI, API de
// respuestas). Aquí se decide qué modelo es, cómo se le pide algo y qué se le
// dice al usuario cuando falla.

import { NOVA_DOWN_MESSAGE } from "@/lib/spark/limits";

import type { Schema } from "./schema";

const MODEL = process.env.SPARK_MODEL ?? "gpt-5.6-luna";
const API_URL = process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1";

/** Tope de una respuesta, con reintentos y todo: más que esto no espera nadie. */
const TIMEOUT_MS = 90_000;
const RETRIES = 2;
const LONGEST_PAUSE_MS = 8_000;

/** Ninguna pantalla dibuja LaTeX, y esta IA lo usa en cuanto ve una fórmula. */
const PLAIN_MATH =
  "Escribe las fórmulas y los símbolos en texto corriente (v = d / t, x², √, ·), nunca en LaTeX.";

export interface NovaMessage {
  /** `developer` es una indicación de la app, no de quien estudia. */
  role: "user" | "assistant" | "developer";
  content: string;
}

export interface NovaRequest {
  system: string;
  messages: NovaMessage[];
  /** Largo máximo. Lo que piensa antes de escribir también cuenta. */
  maxTokens: number;
  /** Cuánto piensa antes de escribir: mejora la respuesta y la demora. */
  effort?: "none" | "low" | "medium";
  /** Obliga a responder con JSON de esta forma, sin texto alrededor. */
  schema?: Schema;
  /** `system` se repite en la llamada siguiente: guardarlo la abarata. */
  reuse?: boolean;
  signal?: AbortSignal;
}

/** La respuesta por partes, a medida que Nova la escribe. */
export async function* streamNova(request: NovaRequest): AsyncGenerator<string> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const signal = request.signal ? AbortSignal.any([request.signal, timeout]) : timeout;

  for (let attempt = 0; ; attempt += 1) {
    let started = false;
    try {
      for await (const text of readReply(await send(request, signal))) {
        started = true;
        yield text;
      }
      return;
    } catch (cause) {
      if (request.signal?.aborted) throw cause;
      if (timeout.aborted) throw new NovaError("busy", `sin respuesta en ${TIMEOUT_MS / 1000} s`);
      const err =
        cause instanceof NovaError ? cause : new NovaError("unreachable", String(cause), { cause });
      const pause = err.retryAfterMs ?? 500 * 4 ** attempt;
      // Con texto ya en pantalla no se reintenta: se vería escrito dos veces.
      const again = !started && attempt < RETRIES && pause <= LONGEST_PAUSE_MS;
      if (!again || (err.reason !== "busy" && err.reason !== "unreachable")) throw err;
      await new Promise((resolve) => setTimeout(resolve, pause));
    }
  }
}

/** La respuesta entera. */
export async function askNova(request: NovaRequest): Promise<string> {
  let reply = "";
  for await (const text of streamNova(request)) reply += text;
  return reply.trim();
}

/** Una respuesta con la forma de `schema`. Null si llegó cortada. */
export async function askNovaForJson<T>(
  request: NovaRequest & { schema: Schema },
): Promise<T | null> {
  const reply = await askNova(request);
  try {
    return JSON.parse(reply) as T;
  } catch {
    return null;
  }
}

// ── La llamada ───────────────────────────────────────────────

async function send(
  { system, messages, maxTokens, effort = "none", schema, reuse }: NovaRequest,
  signal: AbortSignal,
): Promise<ReadableStream<Uint8Array>> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) throw new NovaError("down", "falta OPENAI_API_KEY");

  const response = await fetch(`${API_URL}/responses`, {
    method: "POST",
    cache: "no-store",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: MODEL,
      stream: true,
      // Por defecto OpenAI guarda cada conversación en la cuenta: aquí no.
      store: false,
      service_tier: "default",
      max_output_tokens: maxTokens,
      reasoning: { effort },
      // Solo se guarda en caché lo que se marca: guardar también se cobra.
      prompt_cache_options: { mode: "explicit" },
      input: [
        {
          role: "developer",
          content: [
            {
              type: "input_text",
              text: `${system}\n\n${PLAIN_MATH}`,
              ...(reuse && { prompt_cache_breakpoint: { mode: "explicit" } }),
            },
          ],
        },
        ...messages,
      ],
      ...(schema && {
        text: { format: { type: "json_schema", name: "respuesta", strict: true, schema } },
      }),
    }),
    signal,
  });

  if (!response.ok) {
    const { error } = (await response.json().catch(() => ({}))) as { error?: ApiError };
    throw apiError(error, response);
  }
  if (!response.body) throw new NovaError("unreachable", "respuesta sin contenido");
  return response.body;
}

interface StreamEvent extends ApiError {
  type: string;
  delta?: string;
  response?: { incomplete_details?: { reason?: string } | null; error?: ApiError | null };
}

async function* readReply(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  for await (const event of readEvents(body)) {
    switch (event.type) {
      case "response.output_text.delta":
        if (event.delta) yield event.delta;
        break;
      case "response.completed":
        return;
      case "response.incomplete": {
        const reason = event.response?.incomplete_details?.reason;
        // Se acabó el largo: quien la pidió decide si lo que llegó le sirve.
        if (reason === "max_output_tokens") return;
        throw new NovaError(reason === "content_filter" ? "refused" : "other", `incompleta: ${reason}`);
      }
      case "response.refusal.delta":
        throw new NovaError("refused", "la IA no quiso responder");
      case "response.failed":
        throw apiError(event.response?.error);
      case "error":
        throw apiError(event);
    }
  }
  throw new NovaError("unreachable", "la respuesta se cortó antes de terminar");
}

/** Lee los eventos de la respuesta, aunque lleguen partidos en trozos. */
async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<StreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      const events = (pending + decoder.decode(value, { stream: true })).split(/\r?\n\r?\n/);
      pending = events.pop() ?? "";
      for (const event of events) {
        const data = event
          .split(/\r?\n/)
          .flatMap((line) => (line.startsWith("data:") ? line.slice(5).trim() : []))
          .join("");
        if (data.startsWith("{")) yield JSON.parse(data) as StreamEvent;
      }
    }
  } finally {
    // Si ya nadie la lee, que OpenAI deje de escribirla.
    await reader.cancel().catch(() => {});
  }
}

// ── Cuando falla ─────────────────────────────────────────────

/** Qué se le dice al usuario según lo que pasó. */
const MESSAGES = {
  down: NOVA_DOWN_MESSAGE,
  busy: "Nova tiene mucha demanda ahora mismo. Espera unos segundos e intenta de nuevo.",
  unreachable: "No pude conectar con Nova. Intenta de nuevo en unos segundos.",
  refused: "Nova no puede ayudar con eso. Prueba con otro tema o dilo de otra forma.",
  other: "Nova no pudo responder. Intenta de nuevo en unos segundos.",
};

/** Un fallo de la IA. El detalle va al registro del servidor, nunca a la pantalla. */
export class NovaError extends Error {
  retryAfterMs?: number;

  constructor(
    readonly reason: keyof typeof MESSAGES,
    detail: string,
    options?: ErrorOptions,
  ) {
    super(detail, options);
    this.name = "NovaError";
  }
}

/** Error con un mensaje que se puede mostrar tal cual en pantalla. */
export class UserFacingError extends Error {}

export function friendlyAIError(err: unknown): string {
  if (err instanceof UserFacingError) return err.message;
  return MESSAGES[err instanceof NovaError ? err.reason : "other"];
}

interface ApiError {
  code?: string | null;
  type?: string | null;
  message?: string | null;
}

function apiError(error: ApiError | null | undefined, response?: Response): NovaError {
  const status = response?.status ?? 0;
  const code = [error?.code, error?.type].filter(Boolean).join(" ");
  // El mensaje de una clave rechazada trae parte de la clave.
  const detail = [status || "", code, status === 401 ? "" : error?.message].filter(Boolean).join(" · ");
  const err = new NovaError(reasonFor(status, code), detail);

  const headers = response?.headers;
  const wait = Number(headers?.get("retry-after-ms")) || Number(headers?.get("retry-after")) * 1000;
  if (wait > 0) err.retryAfterMs = wait;
  return err;
}

function reasonFor(status: number, code: string): NovaError["reason"] {
  // Sin saldo o con el tope de gasto alcanzado también llega como 429, pero
  // esperar no lo arregla.
  if (/quota|credit_balance|spend_limit|usage_limit|billing/.test(code)) return "down";
  if (/policy|invalid_prompt|content_filter/.test(code)) return "refused";
  // Clave vencida, sin permiso o modelo retirado.
  if (status === 401 || status === 403 || status === 404) return "down";
  if (status === 429 || status >= 500 || /rate_limit|slow_down|overloaded|server_error/.test(code)) {
    return "busy";
  }
  return "other";
}
