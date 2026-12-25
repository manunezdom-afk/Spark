// El material de un tema son los apuntes que guardó la persona (columna
// `summary`): desde una frase hasta un capítulo entero. A Nova nunca le llegan
// enteros si son largos: cada uso elige qué parte mandar.

import { firstWords } from '@/lib/utils/text';

/** Lo que cabe en un tema: unas 45 páginas. */
export const MAX_NOTES = 120_000;

/** Unas 2000 palabras: suficiente para una sesión sin encarecer cada turno. */
export const MATERIAL_LIMIT = 12_000;

const CUT = '[…]';

/** Recorta apuntes largos en un final de párrafo u oración. */
export function clipMaterial(text: string | null, limit = MATERIAL_LIMIT): string | null {
  const clean = text?.trim();
  if (!clean) return null;
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit);
  const end = Math.max(cut.lastIndexOf('\n'), cut.lastIndexOf('. ') + 1);
  return `${cut.slice(0, end > limit / 2 ? end : limit).trimEnd()}\n${CUT}`;
}

/**
 * Reparte el espacio entre varios textos: los cortos entran enteros y los
 * largos se recortan parejo, así ningún tema ni clase se queda fuera.
 */
export function fitMaterial(
  texts: string[],
  limit = MATERIAL_LIMIT,
  clip: (text: string, limit: number) => string | null = clipMaterial,
): string[] {
  const fitted = [...texts];
  let left = limit;
  texts
    .map((text, index) => ({ index, length: text.length }))
    .sort((a, b) => a.length - b.length)
    .forEach(({ index }, done) => {
      const share = Math.floor(left / (texts.length - done));
      fitted[index] = clip(texts[index], share) ?? '';
      left -= fitted[index].length;
    });
  return fitted;
}

// ── Apuntes largos, por partes ───────────────────────────────

/**
 * Dónde conviene cortar, de mejor a peor: antes de un título, entre párrafos,
 * entre líneas o entre oraciones. El corte va en el primer espacio.
 */
const BREAKS = [/\n(?=#{1,6}\s)/g, /\n\s*\n/g, /\n/g, /[.!?…]\s/g];

/**
 * Parte unos apuntes en trozos parejos de hasta `limit` caracteres, sin cortar
 * una idea por la mitad si se puede evitar.
 */
export function splitMaterial(text: string, limit = MATERIAL_LIMIT): string[] {
  const parts: string[] = [];
  let rest = text.trim();
  for (let left = Math.ceil(rest.length / limit); left > 1; left--) {
    const even = rest.length / left;
    // Lo que queda siempre tiene que caber en las partes que faltan.
    const from = Math.max(even * 0.75, rest.length - (left - 1) * limit);
    const to = Math.min(even * 1.25, limit);
    const cut = breakNear(rest, even, from, to);
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  return rest ? [...parts, rest] : parts;
}

function breakNear(text: string, target: number, from: number, to: number): number {
  const start = Math.ceil(from);
  const zone = text.slice(start, Math.floor(to) + 1);
  for (const pattern of BREAKS) {
    const places = [...zone.matchAll(pattern)].map(
      (match) => start + match.index + match[0].search(/\s/),
    );
    if (places.length) {
      return places.reduce((best, p) => (Math.abs(p - target) < Math.abs(best - target) ? p : best));
    }
  }
  return Math.floor(target);
}

/** La parte de unos apuntes largos que trabaja una sesión. */
export interface NotesPart {
  /** Desde 1. */
  number: number;
  total: number;
  /** De qué trata: el título que más espacio ocupa o, sin títulos, sus primeras palabras. */
  title: string;
  /** De qué trata la parte que sigue. */
  next: string;
}

/**
 * La parte que toca: una por sesión, en el orden de los apuntes, y al terminar
 * vuelve a empezar. Null si caben enteros en una sesión.
 */
export function currentPart(notes: string | null, done: number): (NotesPart & { text: string }) | null {
  const parts = splitMaterial(notes ?? '');
  if (parts.length < 2) return null;
  const index = done % parts.length;
  const titles = partTitles(parts);
  return {
    number: index + 1,
    total: parts.length,
    title: titles[index],
    next: titles[(index + 1) % parts.length],
    text: parts[index],
  };
}

function partTitles(parts: string[]): string[] {
  let open = '';
  const titles = parts.map((part) => {
    // Lo que va antes del primer título sigue siendo de la sección anterior.
    const sections = part.split(/^(?=#{1,6}\s)/m).map((section) => {
      const [, title] = /^#{1,6}\s+(.+)/.exec(section) ?? [];
      open = title?.trim() ?? open;
      return { title: open, length: section.length };
    });
    return sections.reduce((best, s) => (s.length > best.length ? s : best)).title;
  });
  return titles.map((title, i) => {
    // Un título que cubre casi todo no distingue una parte de otra.
    const times = titles.filter((t) => t === title).length;
    if (!title || times > 2) return firstWords(bodyOf(parts[i]));
    return titles.indexOf(title) < i ? `${title} (continuación)` : title;
  });
}

const bodyOf = (part: string) => part.replace(/^#{1,6}\s.*$/gm, '').trim() || part;

const PASSAGES = 6;

/**
 * Pasajes de principio a fin, para preguntar por todos los apuntes sin
 * mandarlos enteros. Cambian cada vez: otra prueba toca otros puntos.
 */
export function spreadMaterial(
  text: string | null,
  limit = MATERIAL_LIMIT,
  random: () => number = Math.random,
): string | null {
  const clean = text?.trim();
  if (!clean) return null;
  if (clean.length <= limit) return clean;
  const share = Math.floor(limit / PASSAGES) - CUT.length - 3;
  return splitMaterial(clean, Math.ceil(clean.length / PASSAGES))
    .map((section) => {
      const starts = [0, ...[...section.matchAll(/\n+/g)].map((m) => m.index + m[0].length)].filter(
        (start) => !start || section.length - start >= share,
      );
      return clipMaterial(section.slice(starts[Math.floor(random() * starts.length)]), share);
    })
    .join('\n\n');
}
