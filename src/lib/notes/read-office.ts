// Word y PowerPoint guardan su texto en varios XML dentro de un zip.

import { strFromU8, unzipSync } from "fflate";

import { listMark, raise, tidy, toItem, type Block } from "./blocks";

type Files = Record<string, Uint8Array>;

/** Solo las partes con texto. Una más grande que esto no es un apunte. */
const PARTS = /^(?:word\/(?:document\d*|styles)\.xml|ppt\/(?:presentation\.xml|(?:slides|notesSlides|diagrams)\/[^/]+\.xml|(?:slides\/)?_rels\/.+\.rels))$/;
const MAX_PART = 50_000_000;

/** Los bloques de un .docx o un .pptx. Null si el zip es de otra cosa. */
export function readOffice(data: ArrayBuffer): { blocks: Block[]; slides?: number } | null {
  const files = unzipSync(new Uint8Array(data), {
    filter: ({ name, originalSize }) => PARTS.test(name) && originalSize < MAX_PART,
  });
  const main = Object.keys(files).find((name) => /^word\/document\d*\.xml$/.test(name));
  if (main) return { blocks: readDocument(files, main) };
  return files["ppt/presentation.xml"] ? readSlides(files) : null;
}

// ── XML ──────────────────────────────────────────────────────

const parse = (files: Files, path: string): Element | null =>
  files[path]
    ? new DOMParser().parseFromString(strFromU8(files[path]), "application/xml").documentElement
    : null;

const children = (node: Element | null | undefined, name: string): Element[] =>
  [...(node?.children ?? [])].filter((child) => child.localName === name);

const all = (node: Element | null | undefined, name: string): Element[] =>
  node ? [...node.getElementsByTagNameNS("*", name)] : [];

const value = (node: Element | undefined, name = "val"): string | undefined =>
  [...(node?.attributes ?? [])].find((a) => a.localName === name)?.value;

/** Lo que no es texto del párrafo: formato, cambios borrados y copias para versiones viejas. */
const NOT_TEXT = new Set(["pPr", "rPr", "del", "Fallback", "txbxContent", "instrText"]);

function textOf(node: Element): string {
  let text = "";
  for (const child of node.children) {
    const name = child.localName;
    if (NOT_TEXT.has(name)) continue;
    if (name === "t") text += child.textContent ?? "";
    else if (name === "tab") text += " ";
    else if (name === "br" || name === "cr") text += "\n";
    else if (name === "noBreakHyphen") text += "-";
    else if (name === "r" && isRaised(child)) text += raise(textOf(child));
    else if (name === "fld" && /slidenum|datetime/.test(value(child, "type") ?? "")) continue;
    else text += textOf(child);
  }
  return text;
}

function isRaised(run: Element): boolean {
  const [format] = children(run, "rPr");
  return (
    value(children(format, "vertAlign")[0]) === "superscript" || Number(value(format, "baseline") ?? 0) > 0
  );
}

/** Los renglones de un párrafo: uno, o varios si la persona los cortó a mano. */
const linesOf = (paragraph: Element): string[] => textOf(paragraph).split("\n").map(tidy).filter(Boolean);

/** Una fila de tabla en un renglón: «Luz: acelera la fase luminosa». */
function rowText(row: Element): string {
  const [first, ...rest] = children(row, "tc")
    .map((cell) => all(cell, "p").flatMap(linesOf).join(" "))
    .filter(Boolean);
  return rest.length ? `${first}: ${rest.join(" · ")}` : (first ?? "");
}

// ── Word ─────────────────────────────────────────────────────

interface Style {
  heading: boolean;
  list: boolean;
  /** El índice repite los títulos: no se lee. */
  index: boolean;
}

function readDocument(files: Files, main: string): Block[] {
  const styleOf = readStyles(parse(files, "word/styles.xml"));
  const found: (Block & { bold?: boolean })[] = [];

  const add = (paragraph: Element) => {
    const [format] = children(paragraph, "pPr");
    const style = styleOf(value(children(format, "pStyle")[0]) ?? "");
    if (style.index) return;
    const [numbering] = children(format, "numPr");
    const list = style.list || (numbering && value(children(numbering, "numId")[0]) !== "0");
    const lines = linesOf(paragraph);
    const bold = lines.length === 1 && lines[0].length <= 90 && !/[.,;]$/.test(lines[0]) && isBold(paragraph);
    for (const text of lines) {
      if (style.heading) found.push({ kind: "heading", text });
      else if (list || listMark(text)) found.push({ kind: "item", text: toItem(text) });
      else found.push({ kind: "text", text, bold });
    }
  };

  const walk = (node: Element) => {
    if (NOT_TEXT.has(node.localName) && node.localName !== "txbxContent") return;
    if (node.localName === "tbl") {
      const rows = children(node, "tr");
      const table = rows.length > 1 && rows.every((row) => children(row, "tc").length > 1 && rowText(row).length < 600);
      // Con una sola celda, o con mucho texto en cada una, es diseño y no una tabla.
      if (table) {
        return rows.forEach((row) => {
          const text = rowText(row);
          if (text) found.push({ kind: "item", text: toItem(text) });
        });
      }
    }
    if (node.localName === "p") add(node);
    for (const child of node.children) walk(child);
  };
  const root = parse(files, main);
  if (root) walk(root);

  // Mucha gente no usa estilos: un renglón en negrita con texto debajo es un título.
  return found.map(({ bold, ...block }, i) =>
    bold && found[i + 1] && !found[i + 1].bold && found[i + 1].kind !== "heading"
      ? { ...block, kind: "heading", text: block.text.replace(/:$/, "") }
      : block,
  );
}

function isBold(paragraph: Element): boolean {
  const runs = all(paragraph, "r").filter((run) => textOf(run).trim());
  return (
    runs.length > 0 &&
    runs.every((run) => {
      const [bold] = children(children(run, "rPr")[0], "b");
      return bold !== undefined && !/^(?:0|false|off)$/.test(value(bold) ?? "");
    })
  );
}

function readStyles(root: Element | null): (id: string) => Style {
  const styles = new Map(all(root, "style").map((style) => [value(style, "styleId"), style]));
  const known = new Map<string, Style>();
  const read = (id: string, depth = 0): Style => {
    const found = known.get(id);
    if (found) return found;
    const style = styles.get(id);
    const name = value(children(style, "name")[0]) ?? id;
    const base = value(children(style, "basedOn")[0]);
    const parent = base && depth < 8 ? read(base, depth + 1) : undefined;
    const own = {
      heading: /^(?:heading|title|subtitle|t[ií]?tulo|subt[ií]?tulo)/i.test(name) || Boolean(parent?.heading),
      list: /^list (?:bullet|number)/i.test(name) || all(style, "numPr").length > 0 || Boolean(parent?.list),
      index: /^(?:toc|tdc|table of figures)/i.test(name),
    };
    known.set(id, own);
    return own;
  };
  return read;
}

// ── PowerPoint ───────────────────────────────────────────────

function readSlides(files: Files): { blocks: Block[]; slides: number } {
  const links = readLinks(files, "ppt/presentation.xml");
  const paths = all(parse(files, "ppt/presentation.xml"), "sldId").flatMap((slide) => {
    // Lleva dos «id»: el suyo y, con prefijo, el del archivo.
    const id = [...slide.attributes].find((a) => a.localName === "id" && a.namespaceURI)?.value;
    return links.filter((link) => link.id === id).map((link) => link.path);
  });
  const blocks = paths.flatMap((path, i) => {
    const slide = parse(files, path);
    if (!slide || value(slide, "show") === "0") return [];
    const related = readLinks(files, path);
    const from = (type: string) =>
      related.filter((link) => link.type.endsWith(`/${type}`)).map((link) => parse(files, link.path));
    return [
      ...shapesOf(slide),
      ...from("diagramData").flatMap((data) => all(data, "p").flatMap(linesOf).map(asItem)),
      ...from("notesSlide").flatMap((notes) => shapesOf(notes, true)),
    ].map((block) => ({ ...block, page: i + 1 }));
  });
  return { blocks, slides: paths.length };
}

const asItem = (text: string): Block => ({ kind: "item", text: toItem(text) });

/** El texto de una diapositiva, con el título primero. De las notas, solo lo que se escribió. */
function shapesOf(slide: Element | null, notes = false): Block[] {
  const blocks: Block[] = [];
  for (const shape of all(slide, "sp")) {
    const [place] = all(shape, "ph");
    const type = value(place, "type") ?? "";
    if (/^(?:sldNum|dt|ftr|hdr|sldImg)$/.test(type) || (notes && type !== "body")) continue;
    const lines = all(shape, "p").flatMap(linesOf);
    if (/^(?:title|ctrTitle)$/.test(type)) {
      if (lines.length) blocks.unshift({ kind: "heading", text: lines.join(" ") });
    } else if (lines.length === 1 || notes) {
      blocks.push(...lines.map((text): Block => ({ kind: "text", text })));
    } else blocks.push(...lines.map(asItem));
  }
  const rows = all(slide, "tr").map(rowText).filter(Boolean);
  return [...blocks, ...rows.map(asItem)];
}

interface Link {
  id: string;
  type: string;
  path: string;
}

/** A qué otros archivos del zip apunta uno. */
function readLinks(files: Files, path: string): Link[] {
  const name = path.replace(/([^/]+)$/, "_rels/$1.rels");
  return all(parse(files, name), "Relationship").map((link) => ({
    id: value(link, "Id") ?? "",
    type: value(link, "Type") ?? "",
    path: new URL(value(link, "Target") ?? "", `file:///${path}`).pathname.slice(1),
  }));
}
