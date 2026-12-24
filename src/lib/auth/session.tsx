"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";

import { guestCookie } from "./guest";

type AuthContextValue = {
  user: User | null;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await getSupabaseBrowserClient().auth.signOut();
    window.location.href = "/login";
  };

  return (
    <AuthContext.Provider value={{ user: session?.user ?? null, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useSparkAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useSparkAuth must be used within AuthProvider");
  return ctx;
}

/**
 * Abre Spark con una carga completa. Al cambiar de persona, las páginas que el
 * navegador guardaba en memoria son de la anterior.
 */
export function openApp(): void {
  window.location.replace("/dashboard");
}

/** Vuelve a Spark y no al sitio principal de Supabase, que puede ser Focus. */
const callbackUrl = () => `${window.location.origin}/auth/callback?next=/dashboard`;

/**
 * Envía el código. Con `create` en falso, un correo sin cuenta da error: así
 * un correo mal escrito no crea una cuenta vacía sin que nadie lo note.
 */
export async function sendCode(email: string, { create }: { create: boolean }): Promise<void> {
  const { error } = await getSupabaseBrowserClient().auth.signInWithOtp({
    email,
    options: { shouldCreateUser: create, emailRedirectTo: callbackUrl() },
  });
  if (error) throw error;
}

export async function verifyCode(email: string, token: string): Promise<void> {
  await rememberGuest();
  const { error } = await getSupabaseBrowserClient().auth.verifyOtp({ email, token, type: "email" });
  if (error) throw error;
}

/** Si sale bien, el navegador se va a Google y vuelve por `/auth/callback`. */
export async function signInWithGoogle(): Promise<void> {
  await rememberGuest();
  const { error } = await getSupabaseBrowserClient().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl() },
  });
  if (error) throw error;
}

/**
 * Entra sin cuenta: Supabase crea un usuario anónimo con el que se puede usar
 * todo Spark. Requiere «Anonymous sign-ins» activado en el proyecto.
 */
export async function signInAsGuest(): Promise<void> {
  const { error } = await getSupabaseBrowserClient().auth.signInAnonymously();
  if (error) throw error;
}

/** Deja el pase del invitado donde el servidor lo encuentra al cambiar de cuenta. */
async function rememberGuest(): Promise<void> {
  const { data } = await getSupabaseBrowserClient().auth.getSession();
  if (data.session && isAnonymousUser(data.session.user)) {
    document.cookie = guestCookie(data.session.access_token);
  }
}

/** Está usando Spark sin cuenta. */
export const isAnonymousUser = (user: User | null): boolean => user?.is_anonymous === true;
