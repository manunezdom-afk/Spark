import { strToU8, zipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";

import { describeFile } from "@/lib/notes/describe-file";
import { readNotesFile } from "@/lib/notes/read-file";
import { topicName } from "@/lib/notes/topic-name";
import { withNotes } from "@/lib/spark/topic-input";
import { MAX_NOTES } from "@/modules/spark/material";

/** Lo que el lector usa de un `File`. */
const file = (name: string, data: Uint8Array, type = "") =>
  ({ name, type, size: data.length, arrayBuffer: async () => data.slice().buffer }) as unknown as File;

const zip = (name: string, parts: Record<string, string>) =>
  file(name, zipSync(Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, strToU8(v)]))));

// ── Word ─────────────────────────────────────────────────────

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const p = (text: string, format = "") => `<w:p><w:pPr>${format}</w:pPr><w:r><w:t>${text}</w:t></w:r></w:p>`;
const bold = (text: string) => `<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>${text}</w:t></w:r></w:p>`;
const cell = (text: string) => `<w:tc>${p(text)}</w:tc>`;
const word = (body: string, name = "apuntes.docx") =>
  zip(name, {
    "word/document.xml": `<w:document ${W}><w:body>${body}</w:body></w:document>`,
    "word/styles.xml": `<w:styles ${W}>
      <w:style w:styleId="Ttulo1"><w:name w:val="heading 1"/></w:style>
      <w:style w:styleId="Propio"><w:name w:val="Mi estilo"/><w:basedOn w:val="Ttulo1"/></w:style>
      <w:style w:styleId="TDC1"><w:name w:val="toc 1"/></w:style>
    </w:styles>`,
  });

describe("un Word", () => {
  it("conserva títulos, listas y tablas, y se salta el índice", async () => {
    const { text, title, pages, cut } = await readNotesFile(
      word(
        [
          p("La célula", '<w:pStyle w:val="Ttulo1"/>'),
          p("Partes ........ 2", '<w:pStyle w:val="TDC1"/>'),
          p("Es la unidad básica de la vida."),
          p("Partes", '<w:pStyle w:val="Propio"/>'),
          p("Membrana", '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="3"/></w:numPr>'),
          p("Núcleo", '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="3"/></w:numPr>'),
          `<w:tbl><w:tr>${cell("Animal")}${cell("Sin pared")}</w:tr><w:tr>${cell("Vegetal")}${cell("Con pared")}</w:tr></w:tbl>`,
        ].join(""),
      ),
    );
    expect(text).toBe(
      "## La célula\n\nEs la unidad básica de la vida.\n\n## Partes\n\n- Membrana\n- Núcleo\n- Animal: Sin pared\n- Vegetal: Con pared",
    );
    expect(title).toBe("La célula");
    expect(pages).toBeNull();
    expect(cut).toBe(false);
  });

  it("toma como título un renglón en negrita con texto debajo", async () => {
    const { text } = await readNotesFile(word(bold("Causas:") + p("La crisis de la monarquía.")));
    expect(text).toBe("## Causas\n\nLa crisis de la monarquía.");
  });

  it("no lee lo borrado ni las copias para versiones viejas", async () => {
    const run = (text: string) => `<w:r><w:t>${text}</w:t></w:r>`;
    const { text } = await readNotesFile(
      word(
        `<w:p>${run("Queda ")}<w:del>${run("borrado ")}</w:del>${run("esto.")}</w:p>
         <w:p><w:r><mc:AlternateContent xmlns:mc="urn:mc"><mc:Choice><w:txbxContent>${p("Un recuadro.")}</w:txbxContent></mc:Choice>
         <mc:Fallback><w:txbxContent>${p("Un recuadro.")}</w:txbxContent></mc:Fallback></mc:AlternateContent></w:r></w:p>`,
      ),
    );
    expect(text).toBe("Queda esto.\n\nUn recuadro.");
  });

  it("escribe los exponentes", async () => {
    const { text } = await readNotesFile(
      word(
        '<w:p><w:r><w:t>E = mc</w:t></w:r><w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:t>2</w:t></w:r></w:p>',
      ),
    );
    expect(text).toBe("E = mc²");
  });
});

// ── PowerPoint ───────────────────────────────────────────────

const P =
  'xmlns:p="urn:p" xmlns:a="urn:a" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const shape = (type: string, ...lines: string[]) =>
  `<p:sp><p:nvSpPr><p:nvPr>${type && `<p:ph type="${type}"/>`}</p:nvPr></p:nvSpPr><p:txBody>${lines
    .map((line) => `<a:p><a:r><a:t>${line}</a:t></a:r></a:p>`)
    .join("")}</p:txBody></p:sp>`;
const slide = (body: string, attributes = "") => `<p:sld ${P} ${attributes}><p:cSld>${body}</p:cSld></p:sld>`;
const link = (id: string, type: string, target: string) =>
  `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`;

const deck = zip("clase.pptx", {
  "ppt/presentation.xml": `<p:presentation ${P}><p:sldIdLst>
    <p:sldId id="256" r:id="rId7"/><p:sldId id="257" r:id="rId2"/><p:sldId id="258" r:id="rId3"/>
  </p:sldIdLst></p:presentation>`,
  "ppt/_rels/presentation.xml.rels": `<Relationships>${link("rId2", "slide", "slides/slide1.xml")}${link("rId7", "slide", "slides/slide9.xml")}${link("rId3", "slide", "/ppt/slides/slide3.xml")}</Relationships>`,
  "ppt/slides/slide9.xml": slide(shape("ctrTitle", "Oferta y demanda") + shape("sldNum", "1")),
  "ppt/slides/slide1.xml": slide(shape("", "Si sube el precio, baja la cantidad", "Se desplaza por gustos") + shape("title", "La demanda")),
  "ppt/slides/_rels/slide1.xml.rels": `<Relationships>${link("rId1", "notesSlide", "../notesSlides/notesSlide1.xml")}</Relationships>`,
  "ppt/notesSlides/notesSlide1.xml": slide(shape("body", "Dar el ejemplo del pan.") + shape("sldNum", "2")),
  "ppt/slides/slide3.xml": slide(shape("title", "Oculta"), 'show="0"'),
});

describe("un PowerPoint", () => {
  it("sigue el orden de la presentación, con las notas y sin lo oculto", async () => {
    const { text, title, pages } = await readNotesFile(deck);
    expect(text).toBe(
      "## Oferta y demanda\n\n## La demanda\n\n- Si sube el precio, baja la cantidad\n- Se desplaza por gustos\n\nDar el ejemplo del pan.",
    );
    expect(title).toBe("Oferta y demanda");
    expect(pages).toEqual({ from: 1, to: 3, total: 3, unit: "diapositiva" });
  });

  it("lee solo las diapositivas pedidas", async () => {
    const { text, pages } = await readNotesFile(deck, { from: 2, to: 2 });
    expect(text).not.toContain("Oferta y demanda");
    expect(pages).toMatchObject({ from: 2, to: 2, total: 3 });
  });
});

// ── Texto y archivos que no se pueden leer ───────────────────

describe("un archivo de texto", () => {
  it("queda como estaba", async () => {
    const { text } = await readNotesFile(file("a.md", strToU8("# La célula\r\n\r\nUna idea.\r\nOtra línea.")));
    expect(text).toBe("## La célula\n\nUna idea.\nOtra línea.");
  });

  it("entiende los que se guardaron en Windows", async () => {
    const latin = Uint8Array.from([..."Educación física"].map((c) => c.charCodeAt(0)));
    expect((await readNotesFile(file("a.txt", latin))).text).toBe("Educación física");
  });

  it("si es muy largo, avisa que no cupo entero", async () => {
    const long = Array.from({ length: 3000 }, (_, i) => `Idea ${i} de unos apuntes que no terminan nunca.`).join("\n\n");
    const read = await readNotesFile(file("a.txt", strToU8(long)));
    expect(read.cut).toBe(true);
    expect(read.text.length).toBeLessThanOrEqual(MAX_NOTES);
    expect(describeFile(read)).toMatch(/^[\d.]+ palabras · se entrenan en \d+ partes, una por sesión$/);
  });
});

describe("un archivo que no sirve", () => {
  it.each([
    ["foto.jpg", [0xff, 0xd8, 0xff], /^Spark lee PDF, Word/],
    ["viejo.doc", [0xd0, 0xcf, 0x11, 0xe0], /^Spark lee PDF, Word/],
    ["vacio.txt", [], /vacío/],
    ["roto.docx", [0x50, 0x4b, 0x03, 0x04, 1, 2], /^No pude abrir/],
  ])("%s: dice por qué", async (name, bytes, message) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(readNotesFile(file(name, Uint8Array.from(bytes)))).rejects.toThrow(message);
  });

  it("un zip cualquiera no es un documento", async () => {
    await expect(readNotesFile(zip("fotos.zip", { "a.txt": "hola" }))).rejects.toThrow(/^Spark lee PDF, Word/);
  });
});

// ── Nombre del tema ──────────────────────────────────────────

describe("topicName", () => {
  const heading = (text: string) => ({ kind: "heading" as const, text });

  it("usa el título del documento", () => {
    expect(topicName("a.pdf", [heading("La Independencia: causas")])).toBe("La Independencia: causas");
    expect(topicName("a.pdf", [heading("Universidad de Chile"), heading("Capítulo 3"), heading("La célula")])).toBe(
      "La célula",
    );
    expect(topicName("a.pdf", [heading("3. La célula")])).toBe("La célula");
  });

  it("o el nombre del archivo, limpio", () => {
    expect(topicName("oferta-y-demanda_final (2).pdf", [])).toBe("Oferta y demanda");
    expect(topicName("Clase 3 - Oferta.pdf", [heading("1. Introducción")])).toBe("Clase 3 - Oferta");
  });

  it.each(["scan0012.pdf", "Documento (3).docx", "IMG_2231.pdf", "a81f0c2e9b41.pdf", "2024-03.pdf", "apuntes.pdf"])(
    "%s no dice nada",
    (name) => expect(topicName(name, [])).toBe(""),
  );
});

describe("withNotes", () => {
  it("suma el archivo a lo que se escribió", () => {
    expect(withNotes({ title: "La célula", summary: null }, "Del archivo.")).toEqual({
      title: "La célula",
      summary: "Del archivo.",
    });
    expect(withNotes({ title: "", summary: "Pegado." }, "Del archivo.").summary).toBe("Pegado.\n\nDel archivo.");
    expect(withNotes({ title: "La célula", summary: null }, undefined).summary).toBeNull();
  });
});
