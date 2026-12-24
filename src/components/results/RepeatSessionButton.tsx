"use client";

import { Loader2, RotateCcw } from "lucide-react";

import { useStartSession } from "@/components/training/useStartSession";
import { Button } from "@/components/ui/button";

import type { SparkLearningSession } from "@/modules/spark/types";

/** Otra sesión igual: mismo método, temas, material y personaje. */
export function RepeatSessionButton({ session }: { session: SparkLearningSession }) {
  const { start, busy } = useStartSession();
  return (
    <Button
      variant="ghost"
      disabled={busy}
      onClick={() =>
        void start({
          engine: session.engine,
          topicIds: session.topic_ids,
          noteIds: session.selected_note_ids,
          persona: session.persona ?? undefined,
          scenario: session.scenario ?? undefined,
          objective: session.objective ?? undefined,
          intensity: session.intensity ?? undefined,
        })
      }
    >
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
      ) : (
        <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
      )}
      {busy ? "Preparando…" : "Repetir este método"}
    </Button>
  );
}
