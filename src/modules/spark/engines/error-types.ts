import type { ErrorType } from "../types";

/** Qué clase de fallo fue, en palabras de quien estudia. */
export const ERROR_TYPE_LABELS: Record<ErrorType, string> = {
  conceptual: "Concepto confundido",
  causal: "Causa y efecto",
  factual: "Dato equivocado",
  application: "Al aplicarlo",
  omission: "Te faltó",
};
