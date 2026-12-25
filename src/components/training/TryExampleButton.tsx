"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { errorMessage, postJson } from "@/lib/utils/request";

import { createSession } from "./useStartSession";

/** Para quien llega sin nada que estudiar: crea los ejemplos y entra en uno. */
export function TryExampleButton({ withoutNova = false }: { withoutNova?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setBusy(true);
    try {
      const { topicIds } = await postJson<{ topicIds: string[] }>("/api/topics/demo", {});
      const session = await createSession({
        engine: withoutNova ? "recall" : "socratic",
        topicIds: topicIds.slice(0, 1),
      });
      router.push(`/sessions/${session.id}`);
    } catch (err) {
      setBusy(false);
      toast.error(errorMessage(err));
    }
  };

  return (
    <p className="text-[14px] text-ink-secondary">
      ¿No tienes nada a mano?{" "}
      <button
        type="button"
        disabled={busy}
        onClick={() => void start()}
        className="inline-flex items-center gap-1.5 font-semibold text-ink underline decoration-spark decoration-2 underline-offset-4 transition-colors hover:text-spark-deep disabled:opacity-60"
      >
        {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />}
        {busy ? "Preparando el ejemplo…" : "Prueba con un tema de ejemplo"}
      </button>
    </p>
  );
}
