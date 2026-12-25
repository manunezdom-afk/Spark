"use client";

import { useState, type DragEvent } from "react";
import { toast } from "sonner";

import { readNotesFile, type NotesFile } from "@/lib/notes/read-file";
import { readTopicInput, withNotes } from "@/lib/spark/topic-input";
import { errorMessage } from "@/lib/utils/request";

export type NotesFileState = ReturnType<typeof useNotesFile>;

/** El aviso de un archivo que no sirvió se va al elegir otro. */
const PROBLEM = "archivo";

/** Un archivo de apuntes que la persona elige o arrastra. */
export function useNotesFile(
  onChange?: (next: NotesFile | null, previous: NotesFile | null) => void,
) {
  const [chosen, setChosen] = useState<{ source: File; notes: NotesFile } | null>(null);
  const [reading, setReading] = useState(false);
  const [dropping, setDropping] = useState(false);
  const file = chosen?.notes ?? null;

  const read = async (source: File, pages?: { from: number; to: number }) => {
    if (reading) return;
    setReading(true);
    toast.dismiss(PROBLEM);
    try {
      const notes = await readNotesFile(source, pages);
      setChosen({ source, notes });
      onChange?.(notes, file);
    } catch (err) {
      toast.error(errorMessage(err), { id: PROBLEM });
    } finally {
      setReading(false);
    }
  };

  return {
    file,
    reading,
    read,
    /** Vuelve a leer el mismo archivo, solo en esas páginas. */
    readPages: (from: number, to: number) => (chosen ? read(chosen.source, { from, to }) : undefined),
    remove: () => {
      setChosen(null);
      onChange?.(null, file);
    },
    /** Hay un archivo encima, a punto de soltarse. */
    dropping,
    dropZone: {
      onDragOver: (e: DragEvent) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setDropping(true);
      },
      onDragLeave: (e: DragEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false);
      },
      onDrop: (e: DragEvent) => {
        setDropping(false);
        const [dropped] = e.dataTransfer.files;
        if (!dropped) return;
        e.preventDefault();
        void read(dropped);
      },
    },
  };
}

/** Lo que alguien trae para estudiar: un nombre, unos apuntes pegados o un archivo. */
export function useTopicInput() {
  const [text, setText] = useState("");
  const notes = useNotesFile((next, previous) => {
    // El nombre que escribió la persona se queda; el que salió del archivo cambia con él.
    setText((now) => (!now.trim() || now === previous?.title ? (next?.title ?? "") : now));
  });
  return {
    text,
    setText,
    notes,
    ...withNotes(readTopicInput(text), notes.file?.text),
    clear: () => {
      notes.remove();
      setText("");
    },
  };
}
