"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { errorMessage, sendJson } from "@/lib/utils/request";

/** Mientras solo hay temas de ejemplo: qué son y cómo quitarlos. */
export function DemoNotice() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const clear = async () => {
    setBusy(true);
    try {
      await sendJson("DELETE", "/api/topics/demo");
      router.refresh();
    } catch (err) {
      setBusy(false);
      toast.error(errorMessage(err));
    }
  };

  return (
    <p className="mb-5 text-[15px] text-ink-secondary">
      Estos temas son ejemplos para que pruebes.{" "}
      <button
        type="button"
        disabled={busy}
        onClick={() => void clear()}
        className="font-semibold text-ink underline decoration-spark decoration-2 underline-offset-4 hover:text-spark-deep disabled:opacity-60"
      >
        {busy ? "Quitando…" : "Quitarlos"}
      </button>
    </p>
  );
}
