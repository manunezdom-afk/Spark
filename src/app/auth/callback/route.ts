import { NextResponse, type NextRequest } from "next/server";

import { claimCookie, GUEST_COOKIE } from "@/lib/auth/guest";
import { safePath } from "@/lib/auth/safe-path";
import { claimGuestProgress } from "@/lib/spark/claim-guest";
import { getSupabaseServerClient } from "@/lib/supabase/server";

/** Vuelta de Google o del enlace del correo. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  if (!code) return NextResponse.redirect(`${origin}/login?error=enlace`);

  const db = await getSupabaseServerClient();
  const { data, error } = await db.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(`${origin}/login?error=enlace`);

  const response = NextResponse.redirect(`${origin}${safePath(searchParams.get("next"))}`);
  const guestToken = request.cookies.get(GUEST_COOKIE)?.value;
  if (guestToken) {
    try {
      const moved = await claimGuestProgress(guestToken, data.user.id);
      if (moved) response.cookies.set(claimCookie("moved"));
    } catch (err) {
      console.error("[auth/callback] no se pudo traer el progreso de invitado", err);
      response.cookies.set(claimCookie("failed"));
    }
    response.cookies.delete(GUEST_COOKIE);
  }
  return response;
}
