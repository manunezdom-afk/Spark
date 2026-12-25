"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils/cn";
import { errorMessage, postJson } from "@/lib/utils/request";

import { NotesFileButton } from "@/components/notes/NotesFileButton";
import { NotesFileCard } from "@/components/notes/NotesFileCard";
import { useTopicInput } from "@/components/notes/useNotesFile";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Segments } from "@/components/ui/segments";
import { Textarea } from "@/components/ui/textarea";

import { MAX_NOTES } from "@/modules/spark/material";
import type { SparkTopic } from "@/modules/spark/types";

import { KairosSubjects } from "./KairosSubjects";

const SOURCES = [
  { value: "text", label: "Escribir o subir" },
  { value: "kairos", label: "Desde Kairos" },
] as const;

/** Un tema nuevo: un nombre, unos apuntes pegados, un archivo o una materia de Kairos. */
export function NewTopicDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<(typeof SOURCES)[number]["value"]>("text");
  const [busy, setBusy] = useState(false);
  const { text, setText, title, summary, notes } = useTopicInput();

  const create = async () => {
    setBusy(true);
    try {
      const { topic } = await postJson<{ topic: SparkTopic }>("/api/topics", { title, summary });
      router.push(`/topics/${topic.id}`);
    } catch (err) {
      setBusy(false);
      toast.error(errorMessage(err));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
      <DialogTrigger asChild>
        <Button variant="spark">
          <Plus className="h-4 w-4" strokeWidth={1.5} />
          Nuevo tema
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Nuevo tema</DialogTitle>
          <DialogDescription>Una materia, un capítulo o una sola idea que quieras dominar.</DialogDescription>
        </DialogHeader>
        <Segments options={SOURCES} value={source} disabled={busy} onChange={setSource} />
        {source === "kairos" ? (
          <KairosSubjects />
        ) : (
          <form
            {...notes.dropZone}
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void create();
            }}
          >
            <Textarea
              aria-label="Nombre del tema o tus apuntes"
              value={text}
              rows={notes.file ? 2 : 6}
              maxLength={MAX_NOTES}
              autoFocus
              disabled={busy}
              placeholder={
                notes.file ? "Nombre del tema (opcional)" : "Escribe un tema, o pega tus apuntes completos"
              }
              className={cn(notes.dropping && "border-spark ring-2 ring-spark/25")}
              onChange={(e) => setText(e.target.value)}
            />
            {notes.file ? (
              <NotesFileCard notes={notes} disabled={busy} />
            ) : (
              <NotesFileButton notes={notes} disabled={busy} className="self-start" />
            )}
            <Button
              type="submit"
              variant="spark"
              size="lg"
              disabled={busy || notes.reading || !(title || summary)}
            >
              {busy ? (summary && !title ? "Nova está leyendo tus apuntes…" : "Guardando…") : "Crear tema"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
