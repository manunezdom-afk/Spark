"use client";

import { useEffect } from "react";
import { toast } from "sonner";

import { CLAIM_COOKIE } from "@/lib/auth/guest";

/** Dice una sola vez si lo hecho como invitado llegó a la cuenta. */
export function ClaimNotice() {
  useEffect(() => {
    // Un aviso lanzado al montar se pierde: el lugar donde aparecen los avisos
    // se monta en el mismo paso, después de este componente.
    const timer = setTimeout(() => {
      const cookies = document.cookie.split("; ");
      const moved = cookies.includes(`${CLAIM_COOKIE}=moved`);
      if (!moved && !cookies.includes(`${CLAIM_COOKIE}=failed`)) return;
      document.cookie = `${CLAIM_COOKIE}=; path=/; max-age=0`;
      if (moved) toast.success("Tu progreso ya está en tu cuenta.");
      else toast.error("Entraste, pero no pude traer lo que hiciste como invitado.");
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  return null;
}
