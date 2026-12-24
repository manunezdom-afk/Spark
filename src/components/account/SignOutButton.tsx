"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";

import { isAnonymousUser, useSparkAuth } from "@/lib/auth/session";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Cierra la sesión. A un invitado se le avisa antes: sin cuenta no hay forma
 * de volver a entrar a sus temas.
 */
export function SignOutButton({ className, children }: { className?: string; children: ReactNode }) {
  const { user, signOut } = useSparkAuth();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => (isAnonymousUser(user) ? setOpen(true) : void signOut())}
      >
        {children}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Vas a perder tu progreso</DialogTitle>
            <DialogDescription>
              Estás como invitado: si sales ahora, no podrás volver a tus temas. Crea una cuenta y
              se guardan contigo.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => void signOut()}>
              Salir igual
            </Button>
            <Button asChild variant="spark">
              <Link href="/login">Guardar mi progreso</Link>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
