import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { claimCookie, GUEST_COOKIE } from "@/lib/auth/guest";
import { claimGuestProgress } from "@/lib/spark/claim-guest";
import { getSupabaseServerClient } from "@/lib/supabase/server";

/** Trae a la cuenta recién abierta lo que se hizo como invitado en este navegador. */
export async function POST() {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user || user.is_anonymous) {
    return NextResponse.json({ error: "Entra con tu cuenta primero." }, { status: 401 });
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(GUEST_COOKIE)?.value;
  if (!token) return NextResponse.json({ moved: false });

  try {
    const moved = await claimGuestProgress(token, user.id);
    cookieStore.delete(GUEST_COOKIE);
    if (moved) cookieStore.set(claimCookie("moved"));
    return NextResponse.json({ moved });
  } catch (err) {
    console.error("[account/claim] no se pudo traer el progreso de invitado", err);
    cookieStore.set(claimCookie("failed"));
    return NextResponse.json({ moved: false }, { status: 500 });
  }
}
