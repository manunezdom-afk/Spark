// El material de un tema son los apuntes que guardó la persona (columna
// `summary`): desde una frase hasta un capítulo entero.

/** Unas 2000 palabras: suficiente para una sesión sin encarecer cada turno. */
export const MATERIAL_LIMIT = 12_000;

/** Recorta apuntes largos en un final de párrafo u oración. */
export function clipMaterial(text: string | null, limit = MATERIAL_LIMIT): string | null {
  const clean = text?.trim();
  if (!clean) return null;
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit);
  const end = Math.max(cut.lastIndexOf('\n'), cut.lastIndexOf('. ') + 1);
  return `${cut.slice(0, end > limit / 2 ? end : limit).trimEnd()}\n[…]`;
}

/**
 * Reparte el espacio entre varios textos: los cortos entran enteros y los
 * largos se recortan parejo, así ningún tema ni clase se queda fuera.
 */
export function fitMaterial(texts: string[], limit = MATERIAL_LIMIT): string[] {
  const fitted = [...texts];
  let left = limit;
  texts
    .map((text, index) => ({ index, length: text.length }))
    .sort((a, b) => a.length - b.length)
    .forEach(({ index }, done) => {
      const share = Math.floor(left / (texts.length - done));
      fitted[index] = clipMaterial(texts[index], share) ?? '';
      left -= fitted[index].length;
    });
  return fitted;
}
