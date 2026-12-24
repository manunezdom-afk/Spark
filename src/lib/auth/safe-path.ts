/**
 * Ruta interna a la que volver después de entrar. Cualquier otra cosa (otro
 * sitio, «//sitio.com», barras invertidas) lleva a Hoy.
 */
export function safePath(value: string | null | undefined): string {
  if (!value || !/^\/(?![/\\])/.test(value) || /[\\\u0000-\u001f]/.test(value)) return "/dashboard";
  return value;
}
