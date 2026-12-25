import { MAX_NOTES } from "@/modules/spark/material";

import type { Block } from "./blocks";
import { pagesToBlocks, type Piece } from "./pdf-layout";

/**
 * Lee el texto de un PDF, desde una página y hasta otra o hasta que no quepa
 * más en un tema.
 */
export async function readPdf(
  data: ArrayBuffer,
  from = 1,
  to = Infinity,
): Promise<{ blocks: Block[]; from: number; to: number; total: number }> {
  // El lector pesa: se descarga solo cuando alguien elige un PDF.
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const port =
    typeof Worker === "undefined"
      ? null
      : new Worker(new URL("pdfjs-dist/legacy/build/pdf.worker.mjs", import.meta.url), {
          type: "module",
        });
  const task = pdfjs.getDocument({
    data,
    worker: port ? pdfjs.PDFWorker.create({ port }) : undefined,
    disableFontFace: true,
    verbosity: 0,
  });
  // Si el lector no baja, lo que se le pida no responde nunca. Se avisa igual que
  // cuando no llega cualquier otra parte de la app.
  const failed = new Promise<never>((_, reject) => {
    port?.addEventListener("error", () => {
      reject(Object.assign(new Error("No arrancó el lector de PDF"), { name: "ChunkLoadError" }));
    });
  });
  const read = async () => {
    const doc = await task.promise;
    const total = doc.numPages;
    const first = Math.min(Math.max(1, from), total);
    const pages: Piece[][] = [];
    let letters = 0;
    let n = first;
    for (; n <= Math.min(to, total) && letters < MAX_NOTES * 1.1; n++) {
      const page = await doc.getPage(n);
      const { transform } = page.getViewport({ scale: 1 });
      const { items } = await page.getTextContent();
      const pieces = items.flatMap((item): Piece[] => {
        if (!("str" in item)) return [];
        const [a, b, c, d, x, y] = pdfjs.Util.transform(transform, item.transform) as number[];
        // Sellos y marcas de agua en diagonal o de costado.
        if (Math.abs(b) > Math.abs(a) * 0.1) return [];
        return [{ text: item.str, x, y, width: item.width, size: Math.hypot(c, d), font: item.fontName }];
      });
      letters += pieces.reduce((sum, piece) => sum + piece.text.length, 0);
      pages.push(pieces);
      page.cleanup();
    }
    return { blocks: pagesToBlocks(pages, first), from: first, to: n - 1, total };
  };
  try {
    return await Promise.race([read(), failed]);
  } finally {
    // Cerrarlo de golpe: si se cayó, despedirse de él tampoco terminaría.
    if (port) port.terminate();
    else await task.destroy();
  }
}
