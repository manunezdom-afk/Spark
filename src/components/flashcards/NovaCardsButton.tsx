"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { errorMessage, postJson } from "@/lib/utils/request";

import { NovaMark } from "@/components/nova/NovaMark";
import { Button } from "@/components/ui/button";

/** Nova saca tarjetas de los apuntes del tema. */
export function NovaCardsButton({ topicId, size }: { topicId: string; size?: "sm" | "default" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const { created } = await postJson<{ created: number }>("/api/nova/flashcards", { topicId });
      if (created) {
        toast.success(`${created} ${created === 1 ? "tarjeta nueva" : "tarjetas nuevas"} para repasar`);
        router.refresh();
      } else {
        toast("Ya tenías esas tarjetas. Agrega más apuntes para sacar otras.");
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant="nova" size={size} disabled={busy} onClick={() => void run()}>
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
      ) : (
        <NovaMark size={14} />
      )}
      {busy ? "Nova está leyendo…" : "Que las cree Nova"}
    </Button>
  );
}
