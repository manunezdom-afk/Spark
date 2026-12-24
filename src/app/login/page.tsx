import { LoginForm } from "@/components/account/LoginForm";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Entrar" };

interface PageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function LoginPage({ searchParams }: PageProps) {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  return (
    <LoginForm guest={Boolean(user?.is_anonymous)} failed={Boolean((await searchParams).error)} />
  );
}
