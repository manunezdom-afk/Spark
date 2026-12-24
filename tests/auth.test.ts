import { describe, expect, it } from "vitest";

import { authErrorMessage, isUnknownAccount } from "@/lib/auth/messages";
import { safePath } from "@/lib/auth/safe-path";

describe("safePath", () => {
  it("acepta rutas de Spark", () => {
    expect(safePath("/topics/abc?x=1")).toBe("/topics/abc?x=1");
  });

  it("lleva a Hoy si la ruta apunta a otro sitio", () => {
    for (const bad of [null, "", "dashboard", "https://otro.com", "//otro.com", "/\\otro.com", "/a\\b", "/\n/otro.com"]) {
      expect(safePath(bad)).toBe("/dashboard");
    }
  });
});

describe("errores de acceso", () => {
  it("reconoce un correo sin cuenta", () => {
    expect(isUnknownAccount({ code: "otp_disabled", message: "Signups not allowed for otp" })).toBe(true);
    expect(isUnknownAccount(new Error("Signups not allowed for otp"))).toBe(true);
    expect(isUnknownAccount(new Error("Invalid login"))).toBe(false);
  });

  it("explica en español lo que pasó", () => {
    expect(authErrorMessage({ status: 429, message: "email rate limit exceeded" })).toMatch(/Espera un minuto/);
    expect(authErrorMessage({ message: "Token has expired or is invalid" })).toMatch(/no coincide o ya venció/);
    expect(authErrorMessage(new TypeError("Failed to fetch"))).toMatch(/Sin conexión/);
    expect(authErrorMessage("algo raro")).toMatch(/Intenta de nuevo/);
  });
});
