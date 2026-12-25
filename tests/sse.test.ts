import { describe, it, expect } from "vitest";
import { extractJsonPayload, stripJsonBlock, encodeSSE } from "@/lib/streaming/sse";

describe("extractJsonPayload", () => {
  it("extracts a valid JSON block", () => {
    const text = "Algo previo.\n\n```json\n{\"type\":\"score\",\"score\":80}\n```";
    const out = extractJsonPayload<{ type: string; score: number }>(text);
    expect(out).toEqual({ type: "score", score: 80 });
  });

  it("returns null on missing block", () => {
    expect(extractJsonPayload("Sin JSON aquí.")).toBeNull();
  });

  it("returns null on malformed JSON", () => {
    const text = "```json\n{not valid\n```";
    expect(extractJsonPayload(text)).toBeNull();
  });

  it("handles JSON without leading newline", () => {
    const text = "```json{\"a\":1}```";
    const out = extractJsonPayload<{ a: number }>(text);
    expect(out).toEqual({ a: 1 });
  });

  it("returns the last block when multiple are present", () => {
    const text =
      "Ejemplo de formato:\n```json\n{\"a\":1}\n```\n\nPayload real:\n```json\n{\"a\":2}\n```";
    const out = extractJsonPayload<{ a: number }>(text);
    expect(out).toEqual({ a: 2 });
  });

  it("falls back to earlier blocks when the last one is malformed", () => {
    const text =
      "```json\n{\"a\":1}\n```\nluego:\n```json\n{broken\n```";
    const out = extractJsonPayload<{ a: number }>(text);
    expect(out).toEqual({ a: 1 });
  });

  it("entiende un bloque al que le faltan las marcas", () => {
    expect(extractJsonPayload('{"type":"oral","number":2}')).toEqual({ type: "oral", number: 2 });
    expect(extractJsonPayload('Bien.\n\n{\n  "type": "oral",\n  "number": 2\n}\n')).toEqual({ type: "oral", number: 2 });
    expect(extractJsonPayload('Escribe {"type": "x"} en tu código.')).toBeNull();
  });
});

describe("stripJsonBlock", () => {
  it("tampoco muestra un bloque sin marcas, ni a medio escribir", () => {
    expect(stripJsonBlock('Bien.\n\n{"type":"oral","number":2}')).toBe("Bien.");
    expect(stripJsonBlock('Bien.\n{ "type": "or')).toBe("Bien.");
    expect(stripJsonBlock('Usa {"type": "x"} aquí.')).toBe('Usa {"type": "x"} aquí.');
  });

  it("removes the json block from text", () => {
    const text = "Texto. ```json\n{\"a\":1}\n```";
    expect(stripJsonBlock(text)).toBe("Texto.");
  });

  it("trims whitespace", () => {
    const text = "Hola.   ";
    expect(stripJsonBlock(text)).toBe("Hola.");
  });
});

describe("encodeSSE", () => {
  it("encodes event with data", () => {
    const out = encodeSSE({ event: "ping", data: { ok: true } });
    expect(out).toContain("event: ping");
    expect(out).toContain('data: {"ok":true}');
    expect(out.endsWith("\n\n")).toBe(true);
  });
});
