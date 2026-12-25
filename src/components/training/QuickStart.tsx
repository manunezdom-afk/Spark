"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils/cn";
import { errorMessage, postJson } from "@/lib/utils/request";

import { NotesFileButton } from "@/components/notes/NotesFileButton";
import { NotesFileCard } from "@/components/notes/NotesFileCard";
import { useTopicInput } from "@/components/notes/useNotesFile";
import { Button } from "@/components/ui/button";

import type { SparkTopic } from "@/modules/spark/types";

import { createSession } from "./useStartSession";

const IDEAS = ["La fotosíntesis", "Oferta y demanda", "La Revolución francesa", "Derivadas"];

/**
 * El camino más corto de Spark: escribes un tema, pegas tus apuntes o subes un
 * archivo y ya estás entrenando, sin pasar por ninguna configuración.
 */
export function QuickStart({
  title,
  showIdeas = false,
  withoutNova = false,
  className,
}: {
  title: string;
  showIdeas?: boolean;
  /** Nova no puede contestar: se entra a De memoria. */
  withoutNova?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  /** Si la sesión falla después de crear el tema, reintentar no lo duplica. */
  const created = useRef<{ input: string; topicId: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const { text, setText, title: topicTitle, summary, notes } = useTopicInput();
  const ready = Boolean(topicTitle || summary) && !busy && !notes.reading;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 260)}px`;
  }, [text]);

  const start = async () => {
    if (!ready) return;
    setBusy(true);
    const input = `${topicTitle}\n${summary}`;
    try {
      if (created.current?.input !== input) {
        const { topic } = await postJson<{ topic: SparkTopic }>("/api/topics", {
          title: topicTitle,
          summary,
        });
        created.current = { input, topicId: topic.id };
      }
      const session = await createSession({
        engine: withoutNova ? "recall" : "socratic",
        topicIds: [created.current.topicId],
      });
      router.push(`/sessions/${session.id}`);
    } catch (err) {
      setBusy(false);
      toast.error(errorMessage(err));
    }
  };

  return (
    <form
      {...notes.dropZone}
      className={cn(
        "rounded-[28px] bg-gradient-spark p-[1.5px] shadow-soft transition-shadow",
        notes.dropping && "ring-4 ring-spark/25",
        className,
      )}
      onSubmit={(e) => {
        e.preventDefault();
        void start();
      }}
    >
      <div className="rounded-[26.5px] bg-white p-5 md:p-6">
        <label htmlFor={id} className="block text-[17px] font-semibold tracking-tight text-ink md:text-[19px]">
          {title}
        </label>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
          <textarea
            id={id}
            ref={ref}
            value={text}
            rows={1}
            disabled={busy}
            placeholder={notes.file ? "Nombre del tema (opcional)" : "Escribe un tema o pega tus apuntes"}
            className="min-h-[48px] w-full flex-1 resize-none rounded-2xl border border-black/[0.08] bg-surface-subtle px-4 py-3 text-[16px] leading-snug text-ink outline-none transition-colors placeholder:text-ink-tertiary focus:border-spark/60 focus:bg-white disabled:opacity-70"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              const oneLine = !summary || notes.file;
              if (e.key === "Enter" && !e.shiftKey && oneLine && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void start();
              }
            }}
          />
          <Button type="submit" variant="spark" size="lg" disabled={!ready} className="shrink-0">
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                Preparando…
              </>
            ) : (
              <>
                Entrenar
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </>
            )}
          </Button>
        </div>
        <NotesFileCard notes={notes} disabled={busy} className="mt-3" />
        {summary && (
          <p className="mt-3 text-[13px] text-ink-secondary">
            {withoutNova
              ? "Escribirás lo que recuerdas y lo compararás con estos apuntes."
              : "Nova te preguntará a partir de estos apuntes."}{" "}
            Quedan guardados como un tema.
          </p>
        )}
        {!notes.file && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <NotesFileButton notes={notes} disabled={busy} />
            {showIdeas && !summary && (
              <>
                <span className="px-1 text-[13px] text-ink-secondary max-sm:w-full">
                  o prueba con
                </span>
                {IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    disabled={busy}
                    className="h-10 rounded-full border border-black/[0.08] bg-white px-3.5 text-[13px] font-medium text-ink-secondary transition-colors hover:border-spark/50 hover:text-ink"
                    onClick={() => {
                      setText(idea);
                      ref.current?.focus();
                    }}
                  >
                    {idea}
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>
    </form>
  );
}
