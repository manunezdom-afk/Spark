import { redirect } from "next/navigation";

import { firstName } from "@/lib/auth/first-name";
import { getUserContext } from "@/lib/spark/queries";
import { getSupabaseServerClient } from "@/lib/supabase/server";

import { WelcomeForm } from "@/components/onboarding/WelcomeForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Bienvenida" };

export default async function OnboardingPage() {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");
  // Quien ya tiene perfil lo edita en Cuenta: aquí empezaría en blanco.
  if (await getUserContext(db, user.id)) redirect("/cuenta");

  return <WelcomeForm name={firstName(user)} />;
}
