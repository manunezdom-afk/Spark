// Un PDF no guarda párrafos: guarda renglones sueltos con su lugar en la hoja.
// Aquí se vuelven a armar, sin encabezados ni números de página.

import { listMark, raise, tidy, toItem, type Block } from "./blocks";

/** Un trozo de texto y dónde está. `y` crece hacia abajo. */
export interface Piece {
  text: string;
  x: number;
  y: number;
  width: number;
  /** Alto de la letra. */
  size: number;
  font: string;
}

interface Line extends Omit<Piece, "width"> {
  right: number;
  page: number;
  /** Dónde empieza su última columna, si es la fila de una tabla. */
  cell: number | null;
}

/** `first` es el número de la primera de estas páginas. */
export function pagesToBlocks(pages: Piece[][], first = 1): Block[] {
  const all = pages.map((pieces, i) => toLines(pieces, first + i));
  const body = mostCommon(all.flat());
  const lines = withoutEdges(all, body.size);
  return toParagraphs(lines).flatMap((paragraph, i, list) => toBlock(paragraph, list[i + 1], body));
}

// ── Renglones ────────────────────────────────────────────────

function toLines(pieces: Piece[], page: number): Line[] {
  const lines: Line[] = [];
  const letters = new Map<Line, Map<string, number>>();
  for (const piece of pieces) {
    const line = lines.at(-1);
    const size = Math.max(piece.size, line?.size ?? 0);
    const same = line && Math.abs(piece.y - line.y) < size * 0.6 && piece.x > line.right - size;
    if (!piece.text.trim()) {
      // Un espacio separa palabras, pero su ancho no es de fiar.
      if (same && !/\s$/.test(line.text)) line.text += " ";
      continue;
    }
    if (!same) {
      const { width, ...rest } = piece;
      const started = { ...rest, right: piece.x + width, page, cell: null };
      lines.push(started);
      letters.set(started, new Map([[piece.font, piece.text.length]]));
      continue;
    }
    const gap = piece.x - line.right;
    // «x²» y no «x2». Los subíndices quedan como se escriben: «CO2».
    const raised = piece.size < line.size * 0.8 && piece.y < line.y - line.size * 0.2;
    const text = raised ? raise(piece.text) : piece.text;
    // Una celda empieza lejos, o justo debajo de la celda de la fila anterior.
    const above = lines.at(-2)?.cell ?? null;
    if (gap > size * 2 || (gap > size * 0.4 && above !== null && Math.abs(piece.x - above) < 1)) {
      line.text = `${line.text.trimEnd()}${line.cell === null ? ": " : " · "}`;
      line.cell = piece.x;
    } else if (gap > size * 0.15 && !/\s$/.test(line.text) && !/^\s/.test(text)) {
      line.text += " ";
    }
    line.text += text;
    line.right = Math.max(line.right, piece.x + piece.width);
    if (piece.size > line.size) Object.assign(line, { size: piece.size, y: piece.y });
    const fonts = letters.get(line)!;
    fonts.set(piece.font, (fonts.get(piece.font) ?? 0) + piece.text.length);
    line.font = [...fonts].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  }
  return lines;
}

interface Body {
  size: number;
  font: string;
}

/** El tamaño y la letra del texto corrido. */
function mostCommon(lines: Line[]): Body {
  const times = new Map<string, { letters: number; line: Line }>();
  for (const line of lines) {
    const key = `${Math.round(line.size * 2)} ${line.font}`;
    const letters = (times.get(key)?.letters ?? 0) + line.text.length;
    times.set(key, { letters, line });
  }
  const most = [...times.values()].reduce<{ letters: number; line: Line } | null>(
    (best, t) => (best && best.letters >= t.letters ? best : t),
    null,
  );
  return { size: most?.line.size ?? 0, font: most?.line.font ?? "" };
}

// ── Encabezados y pies ───────────────────────────────────────

const PAGE_NUMBER =
  /^[\s\-–—|]*(?:p[áa]g(?:ina|s?\.)?\s*\d{1,4}|\d{1,3})(?:\s*(?:\/|de|of)\s*\d{1,4})?[\s\-–—|]*$/i;

const EDGE = 3;

/** Lo que está arriba o abajo de una página, separado del resto por un espacio. */
function edges(lines: Line[], leading: number): Line[] {
  const sorted = [...lines].sort((a, b) => a.y - b.y);
  const group = (from: Line[]) => {
    const end = from.findIndex((line, i) => {
      const next = from[i + 1];
      return next && Math.abs(next.y - line.y) > Math.max(line.size, next.size) * leading * 1.4;
    });
    return end >= 0 && end < EDGE ? from.slice(0, end + 1) : [];
  };
  return [...group(sorted), ...group([...sorted].reverse())];
}

function withoutEdges(pages: Line[][], bodySize: number): Line[] {
  const leading = usualLeading(pages.flat());
  // «Página 3» y «Página 4» son el mismo pie.
  const key = (line: Line) => tidy(line.text).toLowerCase().replace(/\d+/g, "#");
  const times = new Map<string, number>();
  const around = pages.map((page) => edges(page, leading));
  for (const lines of around) {
    for (const text of new Set(lines.map(key))) times.set(text, (times.get(text) ?? 0) + 1);
  }
  return pages.flatMap((page, i) => {
    const extra = new Set(
      around[i].filter((line) => {
        if (PAGE_NUMBER.test(line.text)) return true;
        // El título de una diapositiva también va arriba y a veces se repite.
        const share = line.size > bodySize * 1.1 ? 0.6 : 0.2;
        return times.get(key(line))! >= Math.max(Math.min(3, pages.length), 2, pages.length * share);
      }),
    );
    return page.filter((line) => !extra.has(line));
  });
}

// ── Párrafos ─────────────────────────────────────────────────

const similar = (a: number, b: number) => Math.abs(a - b) <= Math.max(a, b) * 0.1;
const startsLower = (text: string) => /^[\p{Ll}(]/u.test(text);
const HYPHEN = /(\p{L})[-‐‑\u00AD]\s*$/u;
/** Una línea del índice: «Fase luminosa ........ 12». */
const INDEX_LINE = /(?:\.\s?){4,}\d{1,4}$/;

function toParagraphs(all: Line[]): Line[][] {
  const lines = all.filter((line) => !INDEX_LINE.test(line.text.trim()));
  const leading = usualLeading(lines);
  const marginOf = rightMargins(lines);
  /** La palabra siguiente no cabía: el renglón se cortó por espacio y no por gusto. */
  const noRoom = (line: Line, next: Line) => {
    const word = next.text.trim().split(/\s/)[0].length / next.text.length;
    return line.right + word * (next.right - next.x) > marginOf(line) - line.size;
  };
  // En un texto corrido casi todos los renglones siguen en minúscula; en una
  // lista de frases sueltas, ninguno.
  const full = lines.slice(1).filter((next, i) => similar(next.size, lines[i].size) && noRoom(lines[i], next));
  const flows = full.filter((next) => startsLower(next.text)).length > full.length * 0.4;
  const paragraphs: Line[][] = [];

  const continues = (paragraph: Line[], next: Line): boolean => {
    const last = paragraph.at(-1)!;
    if (!similar(last.size, next.size) || next.cell !== null || listMark(tidy(next.text))) return false;
    const wrapped = startsLower(next.text)
      ? HYPHEN.test(last.text) || noRoom(last, next)
      : flows && noRoom(last, next);
    // Sigue en otra columna u otra página.
    if (next.page !== last.page || next.y < last.y) {
      return wrapped && startsLower(next.text) && !/[.:!?]$/.test(last.text.trim());
    }
    if (next.y - last.y > last.size * leading * 1.3) return false;
    if (last.cell !== null) return Math.abs(next.x - last.cell) < last.size && wrapped;

    const inList = listMark(tidy(paragraph[0].text)) !== null;
    const shift = next.x - last.x;
    // Una sangría empieza otro párrafo; en una lista, el texto cuelga de su punto.
    if (inList ? shift < -last.size / 2 : shift > last.size * 0.8 && !startsLower(next.text)) return false;
    return wrapped;
  };

  for (const line of lines) {
    const current = paragraphs.at(-1);
    if (current && continues(current, line)) current.push(line);
    else paragraphs.push([line]);
  }
  return paragraphs;
}

/** La distancia normal entre renglones, medida en letras. */
function usualLeading(lines: Line[]): number {
  const all = lines
    .slice(1)
    .map((line, i) => (line.page === lines[i].page ? (line.y - lines[i].y) / line.size : 0))
    .filter((d) => d > 0.8 && d < 3)
    .sort((a, b) => a - b);
  return all.length ? all[Math.floor(all.length / 2)] : 1.5;
}

/** Hasta dónde llegan los renglones de la misma columna. */
function rightMargins(lines: Line[]): (line: Line) => number {
  const known = new Map<string, number>();
  return ({ size, x, cell }) => {
    const from = cell ?? x;
    const key = `${Math.round(size * 2)} ${Math.round(from / size)}`;
    const margin =
      known.get(key) ??
      lines
        .filter((l) => similar(l.size, size) && Math.abs((l.cell ?? l.x) - from) < size * 6)
        .reduce((right, l) => Math.max(right, l.right), 0);
    known.set(key, margin);
    return margin;
  };
}

// ── De párrafo a bloque ──────────────────────────────────────

function toBlock(lines: Line[], next: Line[] | undefined, body: Body): Block[] {
  const [{ page, size, font, cell }] = lines;
  const text = tidy(
    lines.reduce(
      (whole, { text: line }) =>
        HYPHEN.test(whole) && startsLower(line)
          ? whole.replace(HYPHEN, "$1") + line.trimStart()
          : `${whole} ${line}`,
      "",
    ),
  );
  if (!text) return [];
  const short = text.length <= 90 && !/[.,;:]$/.test(text) && /^[\p{Lu}\d¿¡]/u.test(text);
  const followed = next !== undefined && next[0].font === body.font && similar(next[0].size, body.size);
  const heading =
    (size > body.size * 1.12 && text.length <= 160) ||
    // Negrita o mayúsculas en un renglón solo, con texto debajo.
    (short && cell === null && lines.length === 1 && followed && (font !== body.font || /^[^\p{Ll}]*\p{Lu}{4}[^\p{Ll}]*$/u.test(text)));
  if (heading) return [{ kind: "heading", text, page }];
  const item = cell !== null || listMark(text) !== null;
  return [item ? { kind: "item", text: toItem(text), page } : { kind: "text", text, page }];
}
