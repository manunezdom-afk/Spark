"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";

import { signInAsGuest } from "@/lib/auth/session";

import { Button, type ButtonProps } from "@/components/ui/button";

/** Entra sin cuenta, directo a entrenar. Si no se puede, lleva al acceso normal. */
export function StartNowButton({ children, ...props }: ButtonProps & { children: ReactNode }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setBusy(true);
    try {
      await signInAsGuest();
      router.push("/dashboard");
      router.refresh();
    } catch {
      router.push("/login");
    }
  };

  return (
    <Button variant="spark" size="lg" {...props} disabled={busy} onClick={() => void start()}>
      {busy ? "Entrando…" : children}
      <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
    </Button>
  );
}
