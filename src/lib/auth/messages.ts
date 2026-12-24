interface AuthFailure {
  message?: string;
  code?: string;
  status?: number;
}

const read = (err: unknown): AuthFailure =>
  typeof err === "object" && err !== null ? (err as AuthFailure) : {};

/** El correo no tiene cuenta y no pedimos crearla. */
export function isUnknownAccount(err: unknown): boolean {
  const { code, message = "" } = read(err);
  return code === "otp_disabled" || code === "user_not_found" || /signups not allowed|user not found/i.test(message);
}

/** Los errores de Supabase llegan en inglés: aquí se vuelven algo que se entiende. */
export function authErrorMessage(err: unknown): string {
  const { code = "", message = "", status } = read(err);
  if (/security purposes|rate limit/i.test(message) || status === 429) {
    return "Pediste varios códigos seguidos. Espera un minuto e intenta de nuevo.";
  }
  if (code === "otp_expired" || /expired|invalid.*(token|otp)|(token|otp).*invalid/i.test(message)) {
    return "El código no coincide o ya venció. Revísalo o pide otro.";
  }
  if (/email address.*invalid|validate email/i.test(message) || code === "email_address_invalid") {
    return "Ese correo no parece válido. Revísalo.";
  }
  if (/fetch|network/i.test(message)) return "Sin conexión. Revisa tu internet e intenta de nuevo.";
  return "No pude completar el ingreso. Intenta de nuevo.";
}
