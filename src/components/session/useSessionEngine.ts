"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { isNovaOut } from "@/lib/spark/limits";
import { noteNovaReply } from "@/lib/spark/nova-status";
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

/**
 * Lo último que se supo de cada sesión. Al volver atrás, Next arma la pantalla
 * con los datos de cuando se entró, y la sesión parecería sin empezar.
 */
const latestTurns = new Map<string, SparkSessionTurn[]>();

function freshest(sessionId: string, initial: SparkSessionTurn[]): SparkSessionTurn[] {
  const seen = latestTurns.get(sessionId);
  return seen && seen.length > initial.length ? seen : initial;
}

/** Lleva la conversación con Nova. Cada método dibuja su propia pantalla. */
export function useSessionEngine({
  session,
  initialTurns,
}: {
  session: SparkLearningSession;
  initialTurns: SparkSessionTurn[];
}) {
  const router = useRouter();
  const [turns, setTurns] = useState(() => freshest(session.id, initialTurns));
  const turnsRef = useRef(turns);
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
      let saved = body.retry === true;
      let answered = false;
      let failure: string | null = null;

      const update = (next: SparkSessionTurn[]) => {
        turnsRef.current = next;
        latestTurns.set(session.id, next);
        setTurns(next);
      };
      const addTurn = (turn: SparkSessionTurn) => {
        if (!turnsRef.current.some((t) => t.id === turn.id)) update([...turnsRef.current, turn]);
      };

      const message = { ...body, known: turnsRef.current.length };
      await postSSE(`/api/sessions/${session.id}/message`, message, {
        // La sesión iba más adelante que esta pantalla. Si lo último que hay es
        // justo lo que se envió, sí se había guardado: se cortó la conexión.
        turns: (data) => {
          const all = data as SparkSessionTurn[];
          const lastAnswer = [...all].reverse().find((t) => t.role === "user");
          saved ||= lastAnswer?.content === body.content;
          update(all);
        },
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
        if (!saved) toast("Esta sesión ya había avanzado. Te dejo donde quedó.");
        return saved;
      }
      const problem = failure ?? "La conexión se cortó antes de que Nova terminara.";
      if (saved) {
        setErrorMessage(problem);
        setStatus("error");
      } else {
        // No llegó a guardarse: la pregunta sigue abierta y el usuario
        // conserva su texto para volver a enviarlo. Si insistir no sirve, el
        // aviso se queda en pantalla con lo que sí se puede hacer.
        if (isNovaOut(problem)) setErrorMessage(problem);
        else toast.error(problem);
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
    if (turnsRef.current.at(-1)?.role !== "assistant") void request({ retry: true });
  }, [request, session.status]);

  /** Envía una respuesta. Devuelve false si no llegó a guardarse. */
  const send = useCallback((content: string) => request({ content }), [request]);

  const retry = useCallback(() => void request({ retry: true }), [request]);

  const complete = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setStatus("completing");
    setErrorMessage(null);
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
      const problem =
        err instanceof Error && err.name !== "TypeError"
          ? err.message
          : "Sin conexión. Tu sesión está guardada: intenta terminarla de nuevo.";
      noteNovaReply(problem);
      if (isNovaOut(problem)) setErrorMessage(problem);
      else toast.error(problem);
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
