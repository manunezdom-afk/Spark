"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { errorMessage, sendJson } from "@/lib/utils/request";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";

/** Quita los temas de ejemplo cuando ya no hacen falta. */
export function ClearExamplesButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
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
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="shrink-0 rounded-full px-3 py-1.5 text-[14px] font-medium text-ink-secondary transition-colors hover:bg-black/[0.05] hover:text-ink"
      >
        Quitarlos
      </button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="¿Quitar los ejemplos?"
        description="Se borra también lo que entrenaste con ellos. Tus temas no cambian."
        confirmLabel="Quitarlos"
        busyLabel="Quitando…"
        busy={busy}
        destructive
        onConfirm={() => void clear()}
      />
    </>
  );
}
