"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { errorMessage, sendJson } from "@/lib/utils/request";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { SparkFlashcard } from "@/modules/spark/types";

import { CardFields, isComplete } from "./CardFields";

/** Corrige una tarjeta o la quita. Se monta al abrirla. */
export function EditCardDialog({
  card,
  onClose,
  onSaved,
  onRemoved,
}: {
  card: SparkFlashcard;
  onClose: () => void;
  onSaved: (card: SparkFlashcard) => void;
  /** Ya no está en el repaso; `undo` la devuelve. */
  onRemoved: (card: SparkFlashcard) => void;
}) {
  const [draft, setDraft] = useState({ front: card.front, back: card.back, hint: card.hint ?? "" });
  const [busy, setBusy] = useState(false);

  const send = async (patch: object, done: () => void) => {
    setBusy(true);
    try {
      await sendJson("PATCH", `/api/flashcards/${card.id}`, patch);
      done();
      onClose();
    } catch (err) {
      setBusy(false);
      toast.error(errorMessage(err));
    }
  };

  const save = () =>
    void send(draft, () =>
      onSaved({
        ...card,
        front: draft.front.trim(),
        back: draft.back.trim(),
        hint: draft.hint.trim() || null,
      }),
    );

  return (
    <Dialog open onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Editar tarjeta</DialogTitle>
          <DialogDescription>La fecha de su próximo repaso no cambia.</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (isComplete(draft)) save();
          }}
        >
          <CardFields value={draft} disabled={busy} onChange={setDraft} onSubmit={() => !busy && save()} />
          <div className="flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              className="-ml-3 text-rose-700 hover:bg-rose-50"
              onClick={() => void send({ is_archived: true }, () => onRemoved(card))}
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
              Borrar
            </Button>
            <Button type="submit" variant="spark" disabled={busy || !isComplete(draft)}>
              {busy ? "Guardando…" : "Guardar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Avisa que se quitó una tarjeta y deja devolverla. */
export function toastRemoved(card: SparkFlashcard, onUndone: () => void): void {
  toast("Tarjeta borrada", {
    action: {
      label: "Deshacer",
      onClick: () => {
        sendJson("PATCH", `/api/flashcards/${card.id}`, { is_archived: false })
          .then(onUndone)
          .catch((err) => toast.error(errorMessage(err)));
      },
    },
  });
}
