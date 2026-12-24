"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { readTopicInput } from "@/lib/spark/topic-input";
import { cn } from "@/lib/utils/cn";
import { errorMessage, postJson } from "@/lib/utils/request";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

import type { SparkTopic } from "@/modules/spark/types";

import { KairosSubjects } from "./KairosSubjects";

const SOURCES = [
  { key: "text", label: "Escribir o pegar" },
  { key: "kairos", label: "Desde Kairos" },
] as const;

/** Un tema nuevo: un nombre, unos apuntes pegados o una materia de Kairos. */
export function NewTopicDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<(typeof SOURCES)[number]["key"]>("text");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const { title, summary } = readTopicInput(text);

  const create = async () => {
    setBusy(true);
    try {
      const { topic } = await postJson<{ topic: SparkTopic }>("/api/topics", { title, summary });
      router.push(`/topics/${topic.id}`);
      router.refresh();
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
        <div role="tablist" className="flex rounded-full bg-black/[0.05] p-1">
          {SOURCES.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={source === key}
              disabled={busy}
              onClick={() => setSource(key)}
              className={cn(
                "h-9 flex-1 rounded-full text-[14px] font-semibold transition-colors",
                source === key ? "bg-white text-ink shadow-soft" : "text-ink-secondary hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {source === "kairos" ? (
          <KairosSubjects />
        ) : (
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void create();
            }}
          >
            <Textarea
              aria-label="Nombre del tema o tus apuntes"
              value={text}
              rows={6}
              maxLength={60_000}
              autoFocus
              disabled={busy}
              placeholder="Escribe un tema, o pega tus apuntes completos"
              onChange={(e) => setText(e.target.value)}
            />
            <Button type="submit" variant="spark" size="lg" disabled={busy || !(title || summary)}>
              {busy ? (summary && !title ? "Nova está leyendo tus apuntes…" : "Guardando…") : "Crear tema"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
