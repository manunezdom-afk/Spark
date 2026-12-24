"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { errorMessage, postJson } from "@/lib/utils/request";

import { ENGINE_LABELS } from "@/modules/spark/engines/catalog";
import { ROLEPLAY_SCENARIOS } from "@/modules/spark/engines/scenarios";
import type {
  CreateSessionRequest,
  LearningEngine,
  SparkLearningSession,
} from "@/modules/spark/types";

export interface NewSession {
  engine: LearningEngine;
  topicIds: string[];
  noteIds?: string[];
  persona?: string;
  scenario?: string;
  objective?: CreateSessionRequest["objective"];
  intensity?: CreateSessionRequest["intensity"];
}

/** Crea una sesión y entra en ella. `busy` sigue activo hasta cambiar de pantalla. */
export function useStartSession() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const start = async (input: NewSession) => {
    setBusy(true);
    try {
      const session = await createSession(input);
      router.push(`/sessions/${session.id}`);
    } catch (err) {
      setBusy(false);
      toast.error(errorMessage(err));
    }
  };

  return { start, busy };
}

export async function createSession(input: NewSession): Promise<SparkLearningSession> {
  // Caso real siempre necesita un personaje: sin elegir, va el primero.
  const scene = input.engine === "roleplay" && !input.persona ? ROLEPLAY_SCENARIOS[0] : input;
  const body: CreateSessionRequest = {
    engine: input.engine,
    topic_ids: input.topicIds,
    selected_note_ids: input.noteIds,
    persona: scene.persona,
    scenario: scene.scenario,
    objective: input.objective,
    intensity: input.intensity,
  };
  const { session } = await postJson<{ session: SparkLearningSession }>("/api/sessions", body);
  if (session.engine !== input.engine) {
    toast(
      `${ENGINE_LABELS[input.engine]} todavía no está activado. Empezamos con ${ENGINE_LABELS[session.engine]}.`,
    );
  }
  return session;
}
