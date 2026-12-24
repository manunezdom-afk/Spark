import type { User } from "@supabase/supabase-js";

/** Nombre de pila si la cuenta lo trae (Google lo hace; el correo, no). */
export function firstName(user: Pick<User, "user_metadata">): string | null {
  const { full_name: fullName, name } = user.user_metadata as { full_name?: unknown; name?: unknown };
  const value = [fullName, name].find((v): v is string => typeof v === "string" && v.trim() !== "");
  return value ? value.trim().split(/\s+/)[0] : null;
}
