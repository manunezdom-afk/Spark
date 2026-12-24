"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { toast } from "sonner";

import { authErrorMessage, isUnknownAccount } from "@/lib/auth/messages";
import { sendCode, signInAsGuest, signInWithGoogle, verifyCode } from "@/lib/auth/session";
import { errorMessage, postJson } from "@/lib/utils/request";

import { BrandOrb } from "@/components/brand/BrandOrb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const CODE_LENGTH = 6;
/** Supabase no envía otro código al mismo correo antes de esto. */
const RESEND_SECONDS = 60;

type Busy = "google" | "code" | "verify" | "guest" | null;

export function LoginForm({
  guest,
  failed,
}: {
  /** Ya está usando Spark sin cuenta y viene a guardar su progreso. */
  guest: boolean;
  /** Vuelve de un intento con Google o con un enlace que no funcionó. */
  failed: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<Busy>(null);
  const [unknown, setUnknown] = useState(false);
  const [error, setError] = useState<string | null>(
    failed ? "Ese ingreso no funcionó o el enlace ya se usó. Intenta de nuevo." : null,
  );
  const [wait, setWait] = useState(0);
  const verifying = useRef(false);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const enter = () => {
    router.replace("/dashboard");
    router.refresh();
  };

  const requestCode = async (create: boolean) => {
    const address = email.trim().toLowerCase();
    if (!address) return;
    setBusy("code");
    setError(null);
    try {
      await sendCode(address, { create });
      setSentTo(address);
      setCode("");
      setUnknown(false);
      setWait(RESEND_SECONDS);
    } catch (err) {
      if (isUnknownAccount(err)) setUnknown(true);
      else setError(authErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const verify = async (value: string) => {
    if (!sentTo || verifying.current) return;
    verifying.current = true;
    setBusy("verify");
    setError(null);
    try {
      await verifyCode(sentTo, value);
    } catch (err) {
      setError(authErrorMessage(err));
      setCode("");
      setBusy(null);
      verifying.current = false;
      return;
    }
    if (guest) {
      await postJson<{ moved: boolean }>("/api/account/claim", {})
        .then(({ moved }) => moved && toast.success("Tu progreso ya está en tu cuenta."))
        .catch((err) => toast.error(errorMessage(err)));
    }
    enter();
  };

  const withGoogle = async () => {
    setBusy("google");
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(authErrorMessage(err));
      setBusy(null);
    }
  };

  const asGuest = async () => {
    setBusy("guest");
    setError(null);
    try {
      await signInAsGuest();
      enter();
    } catch (err) {
      setError(authErrorMessage(err));
      setBusy(null);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-[400px] animate-fade-up">
        <Link
          href={guest ? "/dashboard" : "/"}
          className="inline-flex items-center gap-2.5 text-[17px] font-semibold tracking-tight text-ink"
        >
          <BrandOrb size="sm" />
          Spark
        </Link>

        <h1 className="mt-8 text-[34px] font-semibold leading-[1.1] tracking-tight text-ink">
          {sentTo ? "Revisa tu correo" : guest ? "Guarda tu progreso" : "Entra a Spark"}
        </h1>
        <p className="mt-2.5 text-[16px] leading-relaxed text-ink-secondary">
          {sentTo ? (
            <>
              Escribe el código que enviamos a <strong className="font-semibold text-ink">{sentTo}</strong>.
            </>
          ) : guest ? (
            "Elige cómo entrar y lo que ya hiciste se va contigo."
          ) : (
            "Si usas Focus o Kairos, es la misma cuenta."
          )}
        </p>

        {error && (
          <p role="alert" className="mt-5 rounded-2xl bg-rose-50 px-4 py-3 text-[14px] leading-relaxed text-rose-800">
            {error}
          </p>
        )}

        {sentTo ? (
          <form
            className="mt-7 flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (code.length === CODE_LENGTH) void verify(code);
            }}
          >
            <Input
              aria-label="Código de 6 dígitos"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={CODE_LENGTH}
              placeholder="000000"
              value={code}
              disabled={busy === "verify"}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
                setCode(digits);
                if (digits.length === CODE_LENGTH) void verify(digits);
              }}
              className="h-16 rounded-2xl text-center text-[28px] font-semibold tracking-[0.35em] placeholder:text-black/[0.14]"
            />
            <Button type="submit" variant="spark" size="lg" disabled={busy !== null || code.length !== CODE_LENGTH}>
              {busy === "verify" ? "Verificando…" : "Entrar"}
            </Button>
            <div className="mt-2 flex items-center justify-between">
              <Button type="button" variant="ghost" size="sm" onClick={() => setSentTo(null)}>
                <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                Usar otro correo
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={wait > 0 || busy !== null}
                onClick={() => void requestCode(true)}
              >
                {wait > 0 ? `Pedir otro en ${wait} s` : "Pedir otro código"}
              </Button>
            </div>
          </form>
        ) : (
          <div className="mt-7 flex flex-col gap-3">
            <Button variant="outline" size="lg" disabled={busy !== null} onClick={() => void withGoogle()}>
              <GoogleIcon />
              {busy === "google" ? "Abriendo Google…" : "Continuar con Google"}
            </Button>
            <Divider>o con tu correo</Divider>
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void requestCode(unknown);
              }}
            >
              <Input
                type="email"
                aria-label="Tu correo"
                autoComplete="email"
                required
                placeholder="tu@correo.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setUnknown(false);
                }}
                className="h-12 rounded-2xl"
              />
              {unknown && (
                <p role="status" className="rounded-2xl bg-spark-soft px-4 py-3 text-[14px] leading-relaxed text-ink">
                  No hay una cuenta con ese correo. Si está bien escrito, la creamos ahora.
                </p>
              )}
              <Button type="submit" variant="spark" size="lg" disabled={busy !== null || !email.trim()}>
                {busy === "code" ? "Enviando…" : unknown ? "Crear mi cuenta" : "Enviarme un código"}
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            </form>

            {!guest && (
              <>
                <Divider>o sin cuenta</Divider>
                <Button variant="ghost" size="lg" disabled={busy !== null} onClick={() => void asGuest()}>
                  {busy === "guest" ? "Entrando…" : "Probar como invitado"}
                </Button>
                <p className="-mt-1 text-center text-[14px] text-ink-secondary">
                  Si después creas una cuenta, tu progreso se va contigo.
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

function Divider({ children }: { children: string }) {
  return (
    <div className="my-1.5 flex items-center gap-3 text-[14px] text-ink-secondary">
      <span className="h-px flex-1 bg-black/[0.08]" />
      {children}
      <span className="h-px flex-1 bg-black/[0.08]" />
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z" fill="#4285F4" />
      <path d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z" fill="#34A853" />
      <path d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332Z" fill="#FBBC05" />
      <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58Z" fill="#EA4335" />
    </svg>
  );
}
