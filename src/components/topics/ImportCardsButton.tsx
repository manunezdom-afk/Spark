"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Layers, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { errorMessage, postJson } from "@/lib/utils/request";

import { Button } from "@/components/ui/button";

/** Tarjetas a partir de las preguntas y definiciones ya escritas en Kairos. */
export function ImportCardsButton({ topicId }: { topicId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const { created, found } = await postJson<{ created: number; found: number }>(
        "/api/bridge/kairos/flashcards",
        { topicId },
      );
      if (created > 0) {
        toast.success(`${created} ${created === 1 ? "tarjeta nueva" : "tarjetas nuevas"} para repasar`);
        router.refresh();
      } else {
        toast(
          found > 0
            ? "Ya tienes todas las tarjetas de estos apuntes."
            : "Estos apuntes no tienen preguntas ni definiciones todavía.",
        );
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant="outline" size="sm" disabled={busy} onClick={() => void run()}>
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
      ) : (
        <Layers className="h-4 w-4" strokeWidth={1.5} />
      )}
      {busy ? "Creando…" : "Sacarlas de Kairos"}
    </Button>
  );
}
