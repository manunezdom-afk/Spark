import { cookies, headers } from "next/headers";

import { isTimeZone } from "./days";

export const TIME_ZONE_COOKIE = "spark_tz";

/**
 * Zona horaria de quien hace la petición: la que guardó su navegador o, en la
 * primera visita, la que Vercel deduce de su conexión.
 */
export async function getUserTimeZone(): Promise<string | undefined> {
  const saved = (await cookies()).get(TIME_ZONE_COOKIE)?.value;
  const guessed = (await headers()).get("x-vercel-ip-timezone");
  return [saved && decodeURIComponent(saved), guessed].find(isTimeZone);
}
