"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { errorMessage, sendJson } from "@/lib/utils/request";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";

import type { SparkTopic } from "@/modules/spark/types";

export function DeleteTopicButton({
  topic,
  className,
  children,
}: {
  topic: SparkTopic;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await sendJson("DELETE", `/api/topics/${topic.id}`);
      router.replace("/topics");
      router.refresh();
    } catch (err) {
      setBusy(false);
      toast.error(errorMessage(err));
    }
  };

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`¿Borrar «${topic.title}»?`}
        description={`Se borran también su progreso, sus sesiones y sus tarjetas. No se puede deshacer.${
          topic.kairos_subject_id ? " Tus apuntes en Kairos no cambian." : ""
        }`}
        confirmLabel="Borrar tema"
        busyLabel="Borrando…"
        busy={busy}
        destructive
        onConfirm={() => void remove()}
      />
    </>
  );
}
