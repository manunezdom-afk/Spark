// Quien prueba Spark sin cuenta tiene un usuario anónimo de verdad, con sus
// temas y su progreso. Al entrar con una cuenta cambia de usuario: antes de
// eso se guarda su pase, y el servidor lo usa para traer lo que hizo.

/** Cookie con el pase del invitado. Dura lo mismo que el pase: una hora. */
export const GUEST_COOKIE = "spark_guest";

const ONE_HOUR = 60 * 60;

/** Cómo salió el traspaso. El servidor la deja y `ClaimNotice` la muestra y la borra. */
export const CLAIM_COOKIE = "spark_claim";

export const claimCookie = (value: "moved" | "failed") => ({
  name: CLAIM_COOKIE,
  value,
  path: "/",
  maxAge: 10 * 60,
  sameSite: "lax" as const,
});

export function guestCookie(accessToken: string): string {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  return `${GUEST_COOKIE}=${accessToken}; path=/; max-age=${ONE_HOUR}; samesite=lax${secure}`;
}
