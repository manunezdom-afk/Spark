import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NOVA_DOWN_MESSAGE } from "@/lib/spark/limits";
import { postSSE, type SSEHandlers } from "@/lib/streaming/client";

import { useSessionEngine } from "@/components/session/useSessionEngine";

import type { SparkSessionTurn } from "@/modules/spark/types";

import { session, turns } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/lib/streaming/client", () => ({ postSSE: vi.fn() }));

const [question, answer, next] = turns(
  ["assistant", "¿Qué es?"],
  ["user", "Un proceso"],
  ["assistant", "¿Por qué?"],
);

/** Lo que contesta el servidor la próxima vez. */
function serverSends(...events: [keyof SSEHandlers, unknown][]) {
  vi.mocked(postSSE).mockImplementationOnce(async (_url, _body, handlers) => {
    for (const [event, data] of events) (handlers[event] as (d: unknown) => void)?.(data);
  });
}

const open = (id: string, initialTurns: SparkSessionTurn[]) =>
  renderHook(() => useSessionEngine({ session: session(id, { status: "active" }), initialTurns }));

const sent = () => vi.mocked(postSSE).mock.calls.map(([, body]) => body);

describe("la conversación de una sesión", () => {
  beforeEach(() => vi.mocked(postSSE).mockReset());

  it("al volver atrás sigue donde iba, sin empezar de nuevo", async () => {
    serverSends(["done", { turn: question }]);
    const first = open("volver", []);
    await waitFor(() => expect(first.result.current.turns).toEqual([question]));
    expect(sent()).toEqual([{ retry: true, known: 0 }]);
    first.unmount();

    // Next entrega los datos de cuando se abrió: sin ningún turno.
    const second = open("volver", []);
    expect(second.result.current.turns).toEqual([question]);
    expect(postSSE).toHaveBeenCalledTimes(1);
  });

  it("al entrar con una respuesta pendiente, la pide", async () => {
    serverSends(["turns", [question, answer]], ["done", { turn: next }]);
    const { result } = open("pendiente", [question, answer]);
    await waitFor(() => expect(result.current.turns).toEqual([question, answer, next]));
    expect(sent()).toEqual([{ retry: true, known: 2 }]);
  });

  it("si se cortó la conexión después de guardar, reenviar no repite la respuesta", async () => {
    const { result } = open("cortada", [question]);
    serverSends(["turns", [question, answer, next]], ["done", { turn: next }]);
    let saved = false;
    await act(async () => {
      saved = await result.current.send("Un proceso");
    });
    expect(saved).toBe(true);
    expect(result.current.turns).toEqual([question, answer, next]);
  });

  it("si Nova no está, lo deja a la vista aunque la respuesta no se haya guardado", async () => {
    const { result } = open("sin-nova", [question]);
    serverSends(["error", { message: NOVA_DOWN_MESSAGE }]);
    let saved = true;
    await act(async () => {
      saved = await result.current.send("Un proceso");
    });
    expect(saved).toBe(false);
    expect(result.current.errorMessage).toBe(NOVA_DOWN_MESSAGE);
  });

  it("si la sesión avanzó en otro lado, no da por enviado lo que se escribió", async () => {
    const { result } = open("otra-pantalla", [question]);
    serverSends(["turns", [question, answer, next]], ["done", { turn: next }]);
    let saved = true;
    await act(async () => {
      saved = await result.current.send("Otra cosa");
    });
    expect(saved).toBe(false);
    expect(result.current.status).toBe("idle");
    expect(result.current.turns).toEqual([question, answer, next]);
  });
});
