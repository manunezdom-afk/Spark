"use client";

import { useState, type KeyboardEvent } from "react";
import { FileText, X } from "lucide-react";

import { cutNotice, describeFile } from "@/lib/notes/describe-file";
import type { PageRange } from "@/lib/notes/read-file";
import { cn } from "@/lib/utils/cn";

import { Button } from "@/components/ui/button";

import type { NotesFileState } from "./useNotesFile";

/** Con más páginas que estas, quizás solo hace falta un capítulo. */
const LONG_FILE = 15;

/** El archivo que ya se leyó: qué trae, cuánto se usa y cómo quitarlo. */
export function NotesFileCard({
  notes,
  disabled,
  className,
}: {
  notes: NotesFileState;
  disabled?: boolean;
  className?: string;
}) {
  const { file } = notes;
  if (!file) return null;
  const { pages } = file;
  const locked = disabled || notes.reading;
  return (
    <div className={cn("rounded-2xl border border-spark/30 bg-spark-soft/40 p-3.5", className)}>
      <div className="flex items-center gap-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-spark-deep">
          <FileText className="h-[18px] w-[18px]" strokeWidth={1.5} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-ink">{file.name}</p>
          <p className="text-[13px] leading-snug text-ink-secondary">{describeFile(file)}</p>
        </div>
        <button
          type="button"
          aria-label="Quitar el archivo"
          disabled={locked}
          onClick={notes.remove}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-black/[0.05] hover:text-ink disabled:opacity-50"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>
      {pages && (pages.total > LONG_FILE || file.cut) && (
        <PageFields
          key={`${file.name} ${pages.from} ${pages.to}`}
          pages={pages}
          disabled={locked}
          reading={notes.reading}
          onRead={notes.readPages}
        />
      )}
      {file.cut && <p className="mt-2.5 text-[13px] leading-snug text-ink">{cutNotice(file)}</p>}
    </div>
  );
}

/** Para estudiar solo un capítulo de un libro. */
function PageFields({
  pages,
  disabled,
  reading,
  onRead,
}: {
  pages: PageRange;
  disabled?: boolean;
  reading: boolean;
  onRead: (from: number, to: number) => void;
}) {
  const [from, setFrom] = useState(String(pages.from));
  const [to, setTo] = useState(String(pages.to));
  const [first, last] = [Number(from), Number(to)];
  const changed = first !== pages.from || last !== pages.to;
  const valid = first >= 1 && last >= first && last <= pages.total;

  const field = (label: string, value: string, onValue: (value: string) => void) => (
    <input
      aria-label={label}
      value={value}
      inputMode="numeric"
      disabled={disabled}
      className="h-9 w-12 rounded-lg border border-black/[0.10] bg-white text-center text-[16px] tabular-nums text-ink outline-none focus:border-spark/60 disabled:opacity-60"
      onFocus={(e) => e.target.select()}
      onChange={(e) => onValue(e.target.value.replace(/\D/g, "").slice(0, 4))}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key !== "Enter") return;
        // Dentro de un formulario, Enter lo enviaría.
        e.preventDefault();
        if (changed && valid) onRead(first, last);
      }}
    />
  );

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-2 text-[14px] text-ink-secondary">
      <span>De la {pages.unit}</span>
      {field(`Primera ${pages.unit}`, from, setFrom)}
      <span>a la</span>
      {field(`Última ${pages.unit}`, to, setTo)}
      <span>de {pages.total}</span>
      {(changed || reading) && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || !valid}
          onClick={() => onRead(first, last)}
        >
          {reading ? "Leyendo…" : "Leer esas"}
        </Button>
      )}
    </div>
  );
}
