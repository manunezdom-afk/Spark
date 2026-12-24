"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { isLimitMessage } from "@/lib/spark/limits";
import { postSSE } from "@/lib/streaming/client";

import { isHintRequest } from "@/modules/spark/conversation";
import type { SparkLearningSession, SparkSessionTurn } from "@/modules/spark/types";

/**
 * - `streaming`: Nova está respondiendo.
 * - `error`: la respuesta de Nova falló. Lo que escribió el usuario ya está
 *   guardado; `retry` vuelve a pedirla sin repetir su mensaje.
 * - `completing`: evaluando la sesión para mostrar el resumen.
 */
export type EngineStatus = "idle" | "streaming" | "completing" | "error";

const KICKOFF = "[Inicio] Comienza la sesión según tu rol y contexto.";

/** Lleva la conversación con Nova. Cada método dibuja su propia pantalla. */
export function useSessionEngine({
  session,
  initialTurns,
}: {
  session: SparkLearningSession;
  initialTurns: SparkSessionTurn[];
}) {
  const router = useRouter();
  const [turns, setTurns] = useState(initialTurns);
  const [streamingText, setStreamingText] = useState("");
  const [status, setStatus] = useState<EngineStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // El estado de React llega tarde a dos toques seguidos; la referencia no.
  const busyRef = useRef(false);

  const request = useCallback(
    async (body: { content?: string; retry?: boolean }): Promise<boolean> => {
      if (busyRef.current) return false;
      busyRef.current = true;
      setStatus("streaming");
      setStreamingText("");
      setErrorMessage(null);

      // El arranque y los reintentos no dependen de guardar un mensaje nuevo.
      let saved = body.retry === true || body.content === KICKOFF;
      let answered = false;
      let failure: string | null = null;

      const addTurn = (turn: SparkSessionTurn) =>
        setTurns((prev) => (prev.some((t) => t.id === turn.id) ? prev : [...prev, turn]));

      await postSSE(`/api/sessions/${session.id}/message`, body, {
        "user-turn": (data) => {
          saved = true;
          addTurn(data as SparkSessionTurn);
        },
        "text-delta": ({ chunk }) => setStreamingText((prev) => prev + chunk),
        warning: ({ message }) => toast.warning(message, { duration: 6000 }),
        done: (data) => {
          answered = true;
          addTurn(data.turn as SparkSessionTurn);
        },
        error: ({ message }) => {
          failure = message;
        },
      });

      busyRef.current = false;
      setStreamingText("");
      if (answered) {
        setStatus("idle");
        return true;
      }
      const message = failure ?? "La conexión se cortó antes de que Nova terminara.";
      if (saved) {
        setErrorMessage(message);
        setStatus("error");
      } else {
        // No llegó a guardarse: la pregunta sigue abierta y el usuario
        // conserva su texto para volver a enviarlo. El límite del día se
        // queda en pantalla: insistir no sirve y hay que decir qué hacer.
        if (isLimitMessage(message)) setErrorMessage(message);
        else toast.error(message);
        setStatus("idle");
      }
      return saved;
    },
    [session.id],
  );

  // Al entrar: arranca la sesión nueva o pide la respuesta que quedó
  // pendiente si se cerró la página mientras Nova contestaba.
  const startedRef = useRef(false);
  useEffect(() => {
    if (startedRef.current || session.status !== "active") return;
    startedRef.current = true;
    if (initialTurns.length === 0) void request({ content: KICKOFF });
    else if (initialTurns.at(-1)?.role === "user") void request({ retry: true });
  }, [initialTurns, request, session.status]);

  /** Envía una respuesta. Devuelve false si no llegó a guardarse. */
  const send = useCallback((content: string) => request({ content }), [request]);

  const retry = useCallback(() => {
    void request(turns.length === 0 ? { content: KICKOFF } : { retry: true });
  }, [request, turns.length]);

  const complete = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setStatus("completing");
    try {
      const res = await fetch(`/api/sessions/${session.id}/complete`, { method: "POST" });
      // 409: ya estaba cerrada (dos pestañas, doble toque). El resumen existe.
      if (!res.ok && res.status !== 409) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "No pude evaluar la sesión. Intenta de nuevo.");
      }
      router.replace(`/sessions/${session.id}/summary`);
    } catch (err) {
      busyRef.current = false;
      setStatus("idle");
      toast.error(
        err instanceof Error && err.name !== "TypeError"
          ? err.message
          : "Sin conexión. Tu sesión está guardada: intenta terminarla de nuevo.",
      );
    }
  }, [router, session.id]);

  const lastTurn = turns.at(-1);
  return {
    turns,
    streamingText,
    status,
    errorMessage,
    send,
    retry,
    complete,
    hasStarted: turns.some((t) => t.role === "assistant"),
    hasAnswered: turns.some((t) => t.role === "user" && !isHintRequest(t.content)),
    /** Mensaje del usuario que todavía espera respuesta. */
    pending: lastTurn?.role === "user" ? lastTurn.content : null,
  };
}

export type SessionEngine = ReturnType<typeof useSessionEngine>;
