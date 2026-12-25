// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { readNotesFile } from "@/lib/notes/read-file";

/** El PDF más chico posible: cada página, sus renglones. */
function pdf(pages: string[][]): File {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    ...pages.flatMap((lines, i) => {
      const text = lines.map((line, n) => `BT /F1 12 Tf 72 ${700 - n * 15} Td (${line}) Tj ET`).join("\n");
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`,
        `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
      ];
    }),
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, i) => {
    const offset = body.length;
    body += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
    .join("")}`;
  const data = `${body}${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${body.length}\n%%EOF`;
  return new File([Uint8Array.from([...data].map((c) => c.charCodeAt(0)))], "La luz.pdf");
}

const pages = Array.from({ length: 4 }, (_, i) => [`Esta es la idea de la hoja ${i + 1}, que habla de la luz.`]);

describe("un PDF", () => {
  it("se lee entero y toma su nombre", async () => {
    const read = await readNotesFile(pdf(pages));
    expect(read.text.split("\n\n")).toEqual(pages.flat());
    expect(read).toMatchObject({
      title: "La luz",
      pages: { from: 1, to: 4, total: 4, unit: "página" },
      cut: false,
    });
  });

  it("o solo las páginas pedidas", async () => {
    const read = await readNotesFile(pdf(pages), { from: 2, to: 3 });
    expect(read.text.split("\n\n")).toEqual([...pages[1], ...pages[2]]);
    expect(read.pages).toMatchObject({ from: 2, to: 3, total: 4 });
  });

  it("sin texto, dice que es una imagen", async () => {
    await expect(readNotesFile(pdf([[]]))).rejects.toThrow(/^Este archivo es una imagen/);
  });

  it("roto, lo dice", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(readNotesFile(new File(["%PDF-1.4 nada"], "a.pdf"))).rejects.toThrow(/^No pude abrir/);
  });
});
