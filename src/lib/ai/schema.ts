// La forma de una respuesta en JSON. OpenAI la cumple al pie de la letra, con
// una condición: todos los campos van siempre y lo que puede faltar llega en null.

export type Schema = Record<string, unknown>;

export const string: Schema = { type: "string" };
export const stringOrNull: Schema = { type: ["string", "null"] };
export const integer: Schema = { type: "integer" };
export const oneOf = (values: readonly string[]): Schema => ({ type: "string", enum: values });
export const list = (items: Schema): Schema => ({ type: "array", items });
export const object = (properties: Record<string, Schema>): Schema => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
