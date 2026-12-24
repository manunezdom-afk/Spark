"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { errorMessage, sendJson } from "@/lib/utils/request";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import type { SparkTopic } from "@/modules/spark/types";

/** Edita un tema: nombre, categoría y los apuntes que Nova usa para preguntar. */
export function EditTopicButton({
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
  const [title, setTitle] = useState(topic.title);
  const [category, setCategory] = useState(topic.category ?? "");
  const [notes, setNotes] = useState(topic.summary ?? "");

  const openDialog = () => {
    setTitle(topic.title);
    setCategory(topic.category ?? "");
    setNotes(topic.summary ?? "");
    setOpen(true);
  };

  const save = async () => {
    setBusy(true);
    try {
      await sendJson("PATCH", `/api/topics/${topic.id}`, { title, category, summary: notes });
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className={className} onClick={openDialog}>
        {children}
      </button>
      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Editar tema</DialogTitle>
            <DialogDescription>Tu progreso no cambia.</DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (title.trim()) void save();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
              <div className="flex flex-col gap-2">
                <Label htmlFor="tema-nombre">Nombre</Label>
                <Input
                  id="tema-nombre"
                  value={title}
                  maxLength={140}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="tema-categoria">Categoría (opcional)</Label>
                <Input
                  id="tema-categoria"
                  value={category}
                  maxLength={60}
                  placeholder="Biología"
                  onChange={(e) => setCategory(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="tema-apuntes">Tus apuntes (opcional)</Label>
              <Textarea
                id="tema-apuntes"
                value={notes}
                rows={10}
                maxLength={60_000}
                placeholder="Pega aquí lo que quieres que Nova te pregunte"
                className="resize-y"
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" type="button" onClick={() => setOpen(false)} disabled={busy}>
                Cancelar
              </Button>
              <Button variant="spark" type="submit" disabled={busy || !title.trim()}>
                {busy ? "Guardando…" : "Guardar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
