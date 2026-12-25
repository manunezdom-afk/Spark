// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  askNova,
  askNovaForJson,
  friendlyAIError,
  NovaError,
  streamNova,
  UserFacingError,
  type NovaRequest,
} from "@/lib/ai/nova";
import { integer, object } from "@/lib/ai/schema";
import { isNovaOut, NOVA_DOWN_MESSAGE } from "@/lib/spark/limits";
import { GRADES_SCHEMA, QUESTIONS_SCHEMA } from "@/lib/spark/test-prompts";
import { EVALUATION_SCHEMA } from "@/modules/spark/prompts/evaluator";

const ASK: NovaRequest = {
  system: "Eres Nova.",
  messages: [{ role: "user", content: "¿Qué es el ATP?" }],
  maxTokens: 500,
};

const event = (type: string, data: object = {}) =>
  `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
const says = (...parts: string[]) =>
  parts.map((delta) => event("response.output_text.delta", { delta })).join("");
const DONE = event("response.completed", { response: { status: "completed" } });

const cancelled = vi.fn();

/** Una respuesta de OpenAI que llega en trozos de `size` bytes. */
function reply(body: string, size = 4096): Response {
  const bytes = new TextEncoder().encode(body);
  let at = 0;
  return new Response(
    new ReadableStream<Uint8Array>({
      pull(controller) {
        if (at >= bytes.length) return controller.close();
        controller.enqueue(bytes.slice(at, at + size));
        at += size;
      },
      cancel: cancelled,
    }),
  );
}

const failure = (status: number, code: string, headers: Record<string, string> = {}, message = "detalle") =>
  Response.json({ error: { code, type: "error", message } }, { status, headers });

const api = vi.fn<typeof fetch>();
const pauses: number[] = [];

/** OpenAI contesta esto, en orden; la última se repite. */
function openAIAnswers(...answers: (() => Response)[]) {
  let call = 0;
  api.mockImplementation(async (_url, init) => {
    init?.signal?.throwIfAborted();
    return answers[Math.min(call++, answers.length - 1)]();
  });
}
const sent = () => JSON.parse(String(api.mock.calls.at(-1)?.[1]?.body));
const problem = (request: NovaRequest = ASK) =>
  askNova(request).then(
    () => null,
    (err: unknown) => err as NovaError,
  );

beforeEach(() => {
  api.mockReset();
  cancelled.mockReset();
  pauses.length = 0;
  vi.stubGlobal("fetch", api);
  vi.stubGlobal("setTimeout", (done: () => void, ms: number) => {
    pauses.push(ms);
    queueMicrotask(done);
  });
  vi.stubEnv("OPENAI_API_KEY", "clave-de-prueba");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("lo que se le pide a la IA", () => {
  it("no guarda la conversación en OpenAI y manda las instrucciones aparte, sin LaTeX", async () => {
    openAIAnswers(() => reply(says("Energía") + DONE));
    expect(await askNova(ASK)).toBe("Energía");
    expect(sent()).toMatchObject({
      stream: true,
      store: false,
      max_output_tokens: 500,
      reasoning: { effort: "none" },
      input: [
        { role: "developer", content: [{ type: "input_text", text: expect.stringMatching(/^Eres Nova\.\n\n.*LaTeX/) }] },
        { role: "user", content: "¿Qué es el ATP?" },
      ],
    });
    expect(new Headers(api.mock.calls[0][1]?.headers).get("authorization")).toBe("Bearer clave-de-prueba");
  });

  it("solo paga por guardar las instrucciones cuando se van a repetir", async () => {
    openAIAnswers(() => reply(DONE));
    await askNova(ASK);
    expect(JSON.stringify(sent())).not.toContain("prompt_cache_breakpoint");
    await askNova({ ...ASK, reuse: true });
    expect(sent().input[0].content[0].prompt_cache_breakpoint).toEqual({ mode: "explicit" });
  });

  it("para un JSON manda su forma exacta", async () => {
    const schema = object({ score: integer });
    openAIAnswers(() => reply(says('{"score":', "80}") + DONE));
    expect(await askNovaForJson({ ...ASK, schema })).toEqual({ score: 80 });
    expect(sent().text.format).toMatchObject({ type: "json_schema", strict: true, schema });
  });

  it("razona antes de decidir: la explicación, antes que las opciones y que la nota", () => {
    // OpenAI escribe los campos en el orden de la forma.
    const order = (schema: unknown) =>
      [...JSON.stringify(schema).matchAll(/"required":\[([^\]]*)\]/g)].map(([, fields]) => fields);
    expect(order(QUESTIONS_SCHEMA.alternativas)).toContain('"text","explanation","options","correct_index"');
    expect(order(QUESTIONS_SCHEMA.verdadero_falso)).toContain('"text","explanation","correct_index"');
    expect(order(GRADES_SCHEMA)).toContain('"question_id","feedback","score"');
    expect(order(EVALUATION_SCHEMA)).toContain('"errors","breakdown","score","feedback","cards","overcome"');
  });
});

describe("lo que contesta", () => {
  it("llega completa aunque los trozos corten un evento o una letra", async () => {
    const text = "Ñandú: ¿glucólisis? «Sí» · 5 ÷ 2";
    for (const size of [1, 2, 3, 7, 64]) {
      openAIAnswers(() => reply(says(...text.match(/.{1,5}/gu)!) + DONE, size));
      expect(await askNova(ASK)).toBe(text);
    }
  });

  it("si se acaba el largo, vale lo que alcanzó a escribir; un JSON a medias, no", async () => {
    const cut = event("response.incomplete", {
      response: { incomplete_details: { reason: "max_output_tokens" } },
    });
    openAIAnswers(() => reply(says("La idea es") + cut));
    expect(await askNova(ASK)).toBe("La idea es");
    openAIAnswers(() => reply(says('{"score":') + cut));
    expect(await askNovaForJson({ ...ASK, schema: object({ score: integer }) })).toBeNull();
  });

  it("si se niega, lo dice sin insistir", async () => {
    for (const body of [
      event("response.refusal.delta", { delta: "I'm sorry" }),
      event("response.incomplete", { response: { incomplete_details: { reason: "content_filter" } } }),
    ]) {
      openAIAnswers(() => reply(body));
      expect(friendlyAIError(await problem())).toContain("no puede ayudar con eso");
    }
    expect(api).toHaveBeenCalledTimes(2);
  });

  it("deja de pagar por una respuesta que ya nadie lee", async () => {
    openAIAnswers(() => reply(says("Uno ", "dos ", "tres ") + DONE, 80));
    for await (const text of streamNova(ASK)) {
      expect(text).toBe("Uno ");
      break;
    }
    expect(cancelled).toHaveBeenCalled();
  });
});

describe("cuando falla", () => {
  it("insiste si está ocupada, esperando lo que le piden", async () => {
    openAIAnswers(
      () => failure(429, "rate_limit_exceeded", { "retry-after-ms": "1200" }),
      () => failure(503, "server_is_overloaded", { "retry-after": "2" }),
      () => reply(says("Listo") + DONE),
    );
    expect(await askNova(ASK)).toBe("Listo");
    expect(pauses).toEqual([1200, 2000]);
  });

  it("insiste también si la conexión se cae antes de la primera palabra", async () => {
    openAIAnswers(
      () => {
        throw new TypeError("fetch failed");
      },
      () => reply(event("response.failed", { response: { error: { code: "server_error" } } })),
      () => reply(says("Listo") + DONE),
    );
    expect(await askNova(ASK)).toBe("Listo");
  });

  it("no insiste con texto en pantalla, ni para siempre, ni si hay que esperar mucho", async () => {
    openAIAnswers(() => reply(says("A medi")));
    expect(friendlyAIError(await problem())).toContain("No pude conectar");
    expect(api).toHaveBeenCalledTimes(1);

    openAIAnswers(() => failure(500, "server_error"));
    expect(friendlyAIError(await problem())).toContain("intenta de nuevo");
    expect(api).toHaveBeenCalledTimes(1 + 3);

    openAIAnswers(() => failure(429, "rate_limit_exceeded", { "retry-after": "60" }));
    expect((await problem())?.reason).toBe("busy");
    expect(api).toHaveBeenCalledTimes(1 + 3 + 1);
  });

  it("distingue lo que se arregla reintentando de lo que no", async () => {
    const down: [number, string][] = [
      [401, "invalid_api_key"],
      [403, "unsupported_country"],
      [404, "model_not_found"],
      [429, "insufficient_quota"],
      [429, "credit_balance_exhausted"],
      [429, "project_spend_limit_exceeded"],
    ];
    for (const [status, code] of down) {
      openAIAnswers(() => failure(status, code));
      expect(friendlyAIError(await problem()), code).toBe(NOVA_DOWN_MESSAGE);
    }
    expect(api).toHaveBeenCalledTimes(down.length);

    openAIAnswers(() => failure(429, "rate_limit_exceeded"));
    expect(isNovaOut(friendlyAIError(await problem()))).toBe(false);
    openAIAnswers(() => failure(400, "unknown_parameter"));
    expect(friendlyAIError(await problem())).toBe("Nova no pudo responder. Intenta de nuevo en unos segundos.");
  });

  it("sin clave no llama a nadie", async () => {
    vi.stubEnv("OPENAI_API_KEY", " ");
    expect(friendlyAIError(await problem())).toBe(NOVA_DOWN_MESSAGE);
    expect(api).not.toHaveBeenCalled();
  });

  it("no deja en el registro la parte de la clave que trae el error", async () => {
    openAIAnswers(() => failure(401, "invalid_api_key", {}, "Incorrect API key provided: sk-pr***abcd"));
    expect((await problem())?.message).not.toContain("abcd");
  });

  it("si quien preguntó se fue, no insiste", async () => {
    const gone = new AbortController();
    gone.abort();
    openAIAnswers(() => reply(DONE));
    expect(await problem({ ...ASK, signal: gone.signal })).not.toBeInstanceOf(NovaError);
    expect(api).toHaveBeenCalledTimes(1);
  });

  it("un mensaje escrito para la persona se muestra tal cual", () => {
    expect(friendlyAIError(new UserFacingError("Elige otro tema."))).toBe("Elige otro tema.");
    expect(friendlyAIError(new Error("boom"))).not.toContain("boom");
  });
});
