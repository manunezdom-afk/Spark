"use client";

import { useId, useState } from "react";
import { Check, Loader2, Plus, Search } from "lucide-react";
import { toast } from "sonner";

import type { TopicOption } from "@/lib/spark/study-plan";
import { topicNeed } from "@/lib/spark/topic-status";
import { cn } from "@/lib/utils/cn";
import { errorMessage, postJson } from "@/lib/utils/request";

import { MasteryRing } from "@/components/mastery/MasteryRing";
import { NotesFileButton } from "@/components/notes/NotesFileButton";
import { NotesFileCard } from "@/components/notes/NotesFileCard";
import { useTopicInput } from "@/components/notes/useNotesFile";

import type { TopicInfo } from "@/modules/spark/types";

const VISIBLE = 5;

/**
 * Elige los temas de una sesión o una prueba. El mismo campo busca entre los
 * tuyos y agrega uno nuevo: escribes un nombre, pegas tus apuntes o subes un
 * archivo.
 */
export function TopicPicker({
  options,
  selected,
  max,
  onChange,
  onAdd,
}: {
  options: TopicOption[];
  selected: string[];
  max: number;
  onChange: (ids: string[]) => void;
  onAdd: (option: TopicOption) => void;
}) {
  const id = useId();
  const { text, setText, title, summary, notes, clear } = useTopicInput();
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  // Los elegidos al abrir la pantalla van arriba; después el orden no salta.
  const [pinned] = useState(selected);

  const query = summary ? "" : normalize(title);
  const ordered = [...options].sort(
    (a, b) => Number(pinned.includes(b.topic.id)) - Number(pinned.includes(a.topic.id)),
  );
  const matches = ordered.filter((o) => normalize(o.topic.title).includes(query));
  const shown = expanded || query ? matches : matches.slice(0, VISIBLE);
  const isNew = Boolean(summary || title) && !options.some((o) => normalize(o.topic.title) === query);

  const toggle = (topicId: string) => {
    if (selected.includes(topicId)) return onChange(selected.filter((s) => s !== topicId));
    if (max === 1) return onChange([topicId]);
    if (selected.length >= max) {
      toast.error(`Aquí entran hasta ${max} temas.`);
      return;
    }
    onChange([...selected, topicId]);
  };

  const add = async () => {
    if (!isNew || busy) return;
    setBusy(true);
    try {
      const { topic } = await postJson<{ topic: TopicInfo }>("/api/topics", { title, summary });
      onAdd({
        topic,
        level: { score: 0, sessions: 0, openErrors: 0 },
        nextReview: null,
        due: false,
      });
      clear();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div {...notes.dropZone} className="flex flex-col gap-2.5">
      <label htmlFor={id} className="sr-only">
        Busca un tema, escribe uno nuevo o pega tus apuntes
      </label>
      <div
        className={cn(
          "flex items-start gap-3 rounded-2xl border bg-white px-4 focus-within:border-spark/60",
          notes.dropping ? "border-spark ring-2 ring-spark/25" : "border-black/[0.10]",
        )}
      >
        <Search className="mt-[15px] h-[18px] w-[18px] shrink-0 text-ink-tertiary" strokeWidth={1.5} aria-hidden />
        <textarea
          id={id}
          value={text}
          rows={summary && !notes.file ? 5 : 1}
          disabled={busy}
          placeholder={
            notes.file
              ? "Nombre del tema (opcional)"
              : options.length
                ? "Busca, escribe o pega"
                : "Escribe o pega apuntes"
          }
          className="w-full min-w-0 resize-none bg-transparent py-3.5 text-[16px] leading-snug text-ink outline-none placeholder:text-ink-tertiary disabled:opacity-60"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            const pasted = summary && !notes.file;
            if (e.key !== "Enter" || e.shiftKey || pasted || e.nativeEvent.isComposing) return;
            e.preventDefault();
            if (isNew) void add();
            else if (matches.length) {
              toggle(matches[0].topic.id);
              setText("");
            }
          }}
        />
        {!notes.file && (
          <NotesFileButton
            notes={notes}
            disabled={busy}
            label="Archivo"
            className="-mr-2.5 mt-[7px] h-9 border-transparent bg-black/[0.04] px-3 text-[13px]"
          />
        )}
      </div>
      <NotesFileCard notes={notes} disabled={busy} />

      {isNew && (
        <button
          type="button"
          disabled={busy || notes.reading}
          onClick={() => void add()}
          className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-spark/50 bg-spark-soft/60 p-3.5 text-left transition-colors hover:border-spark disabled:opacity-70"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-spark text-white">
            {busy ? (
              <Loader2 className="h-[18px] w-[18px] animate-spin" strokeWidth={1.5} />
            ) : (
              <Plus className="h-[18px] w-[18px]" strokeWidth={1.5} />
            )}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-semibold text-ink">
              {busy ? "Guardando…" : title ? `Agregar «${title}»` : "Agregar estos apuntes"}
            </span>
            <span className="block text-[13px] text-ink-secondary">
              {summary
                ? `Nova te preguntará a partir de ${notes.file ? "tu archivo" : "lo que pegaste"}`
                : "Como tema nuevo"}
            </span>
          </span>
        </button>
      )}

      {shown.map((option) => {
        const { topic, level } = option;
        const active = selected.includes(topic.id);
        return (
          <button
            key={topic.id}
            type="button"
            aria-pressed={active}
            onClick={() => toggle(topic.id)}
            className={cn(
              "flex items-center gap-3.5 rounded-2xl border-2 bg-white p-3 text-left transition-colors",
              active ? "border-spark" : "border-black/[0.06] hover:border-black/[0.16]",
            )}
          >
            <MasteryRing score={level.sessions ? level.score : null} size={44} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold text-ink">{topic.title}</span>
              <span className="block truncate text-[13px] text-ink-secondary">
                {describe(option)}
              </span>
            </span>
            <span
              aria-hidden
              className={cn(
                "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2",
                active ? "border-spark bg-spark text-white" : "border-black/[0.14]",
              )}
            >
              {active && <Check className="h-3.5 w-3.5" strokeWidth={1.5} />}
            </span>
          </button>
        );
      })}
      {shown.length < matches.length && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="self-start rounded-full px-3 py-2 text-[14px] font-semibold text-ink-secondary hover:bg-black/[0.04] hover:text-ink"
        >
          Ver los {matches.length} temas
        </button>
      )}
    </div>
  );
}

function describe(option: TopicOption): string {
  const { topic, level } = option;
  const state =
    topicNeed(option) ?? `${level.sessions} ${level.sessions === 1 ? "sesión" : "sesiones"}`;
  return [topic.is_demo ? "Ejemplo" : topic.category, state].filter(Boolean).join(" · ");
}

function normalize(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
