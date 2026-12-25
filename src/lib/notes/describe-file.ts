import { splitMaterial } from "@/modules/spark/material";

import type { NotesFile } from "./read-file";

const count = (n: number, one: string) =>
  `${new Intl.NumberFormat("es").format(n)} ${one}${n === 1 ? "" : "s"}`;

/** «44 páginas · se entrenan en 10 partes, una por sesión». */
export function describeFile({ pages, text }: NotesFile): string {
  const size = pages
    ? count(pages.to - pages.from + 1, pages.unit)
    : count(text.split(/\s+/).length, "palabra");
  const parts = splitMaterial(text).length;
  return parts > 1 ? `${size} · se entrenan en ${parts} partes, una por sesión` : size;
}

/** Qué quedó fuera y qué hacer con eso. */
export function cutNotice({ pages }: NotesFile): string {
  return pages
    ? `Hasta la ${pages.to} es lo que cabe en un tema. Para lo que sigue, crea otro.`
    : "No cabe entero en un tema: leí lo primero. Para lo que sigue, crea otro.";
}
