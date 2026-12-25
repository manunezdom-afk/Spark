// Si Nova no pudo contestar, Spark lo recuerda un rato: así propone lo que no
// la necesita en vez de llevar a la persona a otro error.

import { NOVA_DOWN_MESSAGE } from "@/lib/spark/limits";

export const NOVA_COOKIE = "spark_nova";
/** Después se vuelve a probar como si nada. */
const REMEMBER_SECONDS = 600;

/** Anota en el navegador cómo le fue a Nova: su error o null si contestó. */
export function noteNovaReply(error: string | null) {
  if (error === NOVA_DOWN_MESSAGE) {
    document.cookie = `${NOVA_COOKIE}=off; path=/; max-age=${REMEMBER_SECONDS}; samesite=lax`;
  } else if (error === null && document.cookie.includes(`${NOVA_COOKIE}=`)) {
    document.cookie = `${NOVA_COOKIE}=; path=/; max-age=0; samesite=lax`;
  }
}
