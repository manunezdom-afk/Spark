"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";

/**
 * Borra una sesión, o todas las de un estado, después de confirmar. El botón
 * que lo abre lo pone quien lo usa.
 */
export function DeleteSessionButton({
  target,
  title,
  description,
  className,
  label,
  children,
}: {
  target: { id: string } | { status: "active" | "completed" };
  title: string;
  description: string;
  className?: string;
  /** Para lectores de pantalla, cuando el botón es solo un ícono. */
  label?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      const res =
        "id" in target
          ? await fetch(`/api/sessions/${target.id}`, { method: "DELETE" })
          : await fetch(`/api/sessions?status=${target.status}`, {
              method: "DELETE",
              headers: { "x-confirm": "clear-all-sessions" },
            });
      if (!res.ok) throw new Error();
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("No pude borrarla. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" aria-label={label} title={label} className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        confirmLabel="Borrar"
        busyLabel="Borrando…"
        busy={busy}
        destructive
        onConfirm={() => void remove()}
      />
    </>
  );
}
