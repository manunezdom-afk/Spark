"use client";

import { useRef } from "react";
import { FileUp, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils/cn";

import type { NotesFileState } from "./useNotesFile";

/** Por extensión y por tipo: cada teléfono filtra con uno distinto. */
const ACCEPT = [
  ".pdf,.docx,.pptx,.txt,.md",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain,text/markdown",
].join(",");

/** Trae unos apuntes desde un archivo. */
export function NotesFileButton({
  notes,
  disabled,
  label = "Sube un PDF, Word o PowerPoint",
  className,
}: {
  notes: NotesFileState;
  disabled?: boolean;
  label?: string;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const Icon = notes.reading ? Loader2 : FileUp;
  return (
    <>
      <button
        type="button"
        disabled={disabled || notes.reading}
        onClick={() => input.current?.click()}
        className={cn(
          "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-black/[0.10] bg-white px-4 text-[14px] font-semibold text-ink transition-colors hover:border-spark/60 disabled:opacity-60",
          className,
        )}
      >
        <Icon
          className={cn("h-4 w-4 text-spark-deep", notes.reading && "animate-spin")}
          strokeWidth={1.5}
          aria-hidden
        />
        {notes.reading ? "Leyendo…" : label}
      </button>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          const [chosen] = e.target.files ?? [];
          // Vaciarlo deja elegir el mismo archivo otra vez.
          e.target.value = "";
          if (chosen) void notes.read(chosen);
        }}
      />
    </>
  );
}
