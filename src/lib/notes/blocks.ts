// Unos apuntes leídos de un archivo, antes de volverse texto.

import { MAX_NOTES } from "@/modules/spark/material";

export interface Block {
  /** Un punto de lista lleva su marca: «- …» o «1. …». */
  kind: "heading" | "item" | "text";
  text: string;
  /** Página o diapositiva donde empieza. */
  page?: number;
}

/** Sin guiones de corte, espacios raros ni letras de fuentes de símbolos. */
export const tidy = (text: string): string =>
  text
    .normalize("NFC")
    .replace(/[\u00AD\u200B-\u200D\u2060\uFEFF]/g, "")
    .replace(/[\uE000-\uF8FF\s]+/g, " ")
    .trim();

const RAISED: Record<string, string> = Object.fromEntries([..."0123456789-"].map((c, i) => [c, "⁰¹²³⁴⁵⁶⁷⁸⁹⁻"[i]]));

/** «10²³» y no «1023». Lo que no es un número queda igual. */
export const raise = (text: string): string =>
  /^[-−–]?\d{1,3}$/.test(text) ? [...text.replace(/[−–]/, "-")].map((c) => RAISED[c]).join("") : text;

const BULLET = /^(?:[•●○◦▪■□▫◆◇‣⁃∙·➢➤➔→✓✔*\uE000-\uF8FF]\s*|[-–—]\s+|o\s+(?=\p{Lu}))/u;
const NUMBER = /^\(?(?:\d{1,2}|[a-z])[.)]\s+(?=\S)/;

/** La marca con que empieza un punto de lista, como se guarda. Null si no es uno. */
export function listMark(text: string): { mark: string; rest: string } | null {
  const bullet = BULLET.exec(text);
  if (bullet) return { mark: "- ", rest: text.slice(bullet[0].length) };
  const number = NUMBER.exec(text);
  return number && { mark: `${number[0].trim()} `, rest: text.slice(number[0].length) };
}

/** Un punto de lista; si el texto no trae su marca, lleva un guion. */
export function toItem(text: string): string {
  const own = listMark(text);
  return own ? own.mark + own.rest : `- ${text}`;
}

const hasWords = (text: string) => /\p{L}{2}|\d/u.test(text);

/**
 * El texto que se guarda en el tema: los títulos con «##» y las listas juntas.
 * Si no cabe, llega hasta el último bloque que entra entero.
 */
export function toNotes(blocks: Block[], max = MAX_NOTES): { text: string; last?: Block; cut: boolean } {
  let text = "";
  let title = "";
  let last: Block | undefined;
  for (const block of blocks) {
    if (!hasWords(block.text)) continue;
    // Una diapositiva que sigue a otra suele repetir su título.
    if (block.kind === "heading") {
      if (block.text === title) continue;
      title = block.text;
    }
    const line = block.kind === "heading" ? `## ${block.text}` : block.text;
    const inList = block.kind === "item" && last?.kind === "item";
    const next = `${text}${text && (inList ? "\n" : "\n\n")}${line}`;
    if (next.length > max) return last ? { text, last, cut: true } : { text: next.slice(0, max), last: block, cut: true };
    text = next;
    last = block;
  }
  return { text, last, cut: false };
}
