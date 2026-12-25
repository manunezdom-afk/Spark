// Lee un archivo de apuntes en el dispositivo de la persona. El archivo no se
// sube a ninguna parte: a Spark solo llega su texto, cuando se guarda el tema.

import { toNotes, type Block } from "./blocks";
import { topicName } from "./topic-name";

export interface NotesFile {
  /** Como se llama en el dispositivo. */
  name: string;
  /** Un nombre para el tema. Vacío si el archivo no da pistas. */
  title: string;
  text: string;
  /** Lo que se leyó, si el archivo tiene páginas. */
  pages: PageRange | null;
  /** No cupo todo lo que se pidió leer. */
  cut: boolean;
}

export interface PageRange {
  from: number;
  to: number;
  total: number;
  unit: "página" | "diapositiva";
}

/** Un problema con el archivo, dicho para la persona. */
class NotesFileError extends Error {}

const MAX_BYTES = 80_000_000;

const UNKNOWN =
  "Spark lee PDF, Word (.docx), PowerPoint (.pptx) y texto. Guarda este archivo como PDF y súbelo otra vez.";
const BROKEN = "No pude abrir este archivo. Prueba con otra copia o pega el texto.";
const NO_TEXT = "Este archivo es una imagen: no tiene texto que se pueda leer. Prueba con otra copia o pega el texto.";

export async function readNotesFile(
  file: File,
  range?: Pick<PageRange, "from" | "to">,
): Promise<NotesFile> {
  if (file.size > MAX_BYTES) {
    throw new NotesFileError("Este archivo es muy pesado. Sube solo el capítulo que vas a estudiar.");
  }
  try {
    const { blocks, pages, more } = await readBlocks(file, range);
    const { text, last, cut } = toNotes(blocks);
    if (!isReadable(text)) throw new NotesFileError(NO_TEXT);
    return {
      name: file.name,
      title: topicName(file.name, blocks),
      text,
      pages: pages && { ...pages, to: cut ? (last?.page ?? pages.to) : pages.to },
      cut: cut || more,
    };
  } catch (err) {
    if (err instanceof NotesFileError) throw err;
    const name = err instanceof Error ? err.name : "";
    if (name === "PasswordException") {
      throw new NotesFileError("Este PDF tiene contraseña. Guárdalo sin ella y súbelo otra vez.");
    }
    if (name === "ChunkLoadError") {
      throw new NotesFileError("No pude descargar el lector de archivos. Revisa tu internet o recarga la página.");
    }
    console.error("[notes]", err);
    throw new NotesFileError(BROKEN);
  }
}

interface Reading {
  blocks: Block[];
  pages: PageRange | null;
  /** Quedaron páginas pedidas sin leer. */
  more: boolean;
}

async function readBlocks(file: File, range?: Pick<PageRange, "from" | "to">): Promise<Reading> {
  const data = await file.arrayBuffer();
  const start = new TextDecoder("latin1").decode(data.slice(0, 1024));

  if (start.includes("%PDF-")) {
    const { readPdf } = await import("./read-pdf");
    const { blocks, ...read } = await readPdf(data, range?.from, range?.to);
    const asked = Math.min(range?.to ?? read.total, read.total);
    return { blocks, pages: { ...read, unit: "página" }, more: read.to < asked };
  }
  if (start.startsWith("PK\x03\x04")) {
    const { readOffice } = await import("./read-office");
    const read = readOffice(data);
    if (!read) throw new NotesFileError(UNKNOWN);
    const { blocks, slides: total } = read;
    if (!total) return { blocks, pages: null, more: false };
    const from = Math.min(Math.max(1, range?.from ?? 1), total);
    const to = Math.min(range?.to ?? total, total);
    return {
      blocks: blocks.filter(({ page = 1 }) => page >= from && page <= to),
      pages: { from, to, total, unit: "diapositiva" },
      more: false,
    };
  }
  const isText = file.type.startsWith("text/") || /\.(?:txt|md|markdown|text)$/i.test(file.name);
  const text = isText && !start.startsWith("{\\rtf") ? decode(data) : null;
  if (text === null || text.includes("\0")) throw new NotesFileError(UNKNOWN);
  if (!text.trim()) throw new NotesFileError("Este archivo está vacío.");
  return { blocks: textBlocks(text), pages: null, more: false };
}

/** Un texto guardado en Windows no siempre viene en UTF-8. */
function decode(data: ArrayBuffer): string {
  const [a, b] = new Uint8Array(data);
  if (a === 0xff && b === 0xfe) return new TextDecoder("utf-16le").decode(data);
  if (a === 0xfe && b === 0xff) return new TextDecoder("utf-16be").decode(data);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    return new TextDecoder("windows-1252").decode(data);
  }
}

/** Los párrafos quedan como estaban, con sus saltos de línea y sus marcas. */
const textBlocks = (text: string): Block[] =>
  text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replace(/[ \t]+$/gm, "").replace(/^\n+/, ""))
    .filter((paragraph) => paragraph.trim())
    .map((paragraph) => {
      const [, title] = /^#{1,6}\s+(.+)$/.exec(paragraph.trim()) ?? [];
      return title ? { kind: "heading", text: title } : { kind: "text", text: paragraph };
    });

/**
 * ¿Hay texto de verdad? Una foto escaneada no trae letras y algunos PDF las
 * traen cambiadas: «ƚĞŽƌşĂ» donde se ve «teoría».
 */
function isReadable(text: string): boolean {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  const odd = text.match(/[\u0100-\u024F]/g)?.length ?? 0;
  return letters > 0 && odd < letters * 0.4;
}
