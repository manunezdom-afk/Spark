"use client";

import { startTransition, useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RotateCw } from "lucide-react";

import { BrandOrb } from "@/components/brand/BrandOrb";
import { Button } from "@/components/ui/button";

export interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/** Una pantalla falló al cargar. Ofrece reintentar sin perder la app. */
export function ErrorScreen({ error, reset }: ErrorPageProps) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Message title="No pude cargar esta pantalla" detail="Tu progreso está guardado. Suele ser la conexión.">
      <Button
        variant="spark"
        size="lg"
        onClick={() =>
          // `reset` solo repite lo que ya falló: primero hay que volver a pedir los datos.
          startTransition(() => {
            router.refresh();
            reset();
          })
        }
      >
        <RotateCw className="h-4 w-4" strokeWidth={1.5} />
        Reintentar
      </Button>
      <Button asChild variant="ghost" size="lg">
        <Link href="/dashboard">Ir a Hoy</Link>
      </Button>
    </Message>
  );
}

/** La dirección no existe o ese contenido se borró. */
export function NotFoundScreen() {
  return (
    <Message title="Esto ya no está aquí" detail="Puede que lo hayas borrado o que el enlace esté incompleto.">
      <Button asChild variant="spark" size="lg">
        <Link href="/dashboard">Ir a Hoy</Link>
      </Button>
    </Message>
  );
}

/** Se abrió una pantalla sin internet. Se carga sola cuando vuelve. */
export function OfflineScreen() {
  useEffect(() => {
    const reload = () => window.location.reload();
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, []);

  return (
    <Message
      title="Estás sin conexión"
      detail="Lo que ya hiciste está guardado. Esta pantalla se abre sola cuando vuelva internet."
    >
      <Button variant="spark" size="lg" onClick={() => window.location.reload()}>
        <RotateCw className="h-4 w-4" strokeWidth={1.5} />
        Reintentar
      </Button>
    </Message>
  );
}

function Message({
  title,
  detail,
  children,
}: {
  title: string;
  detail: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-[80dvh] max-w-md animate-fade-up flex-col items-center justify-center px-5 py-12 text-center">
      <BrandOrb size="lg" />
      <h1 className="mt-7 text-balance text-[28px] font-semibold leading-tight tracking-tight text-ink md:text-[32px]">
        {title}
      </h1>
      <p className="mt-2.5 text-[16px] leading-relaxed text-ink-secondary">{detail}</p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">{children}</div>
    </div>
  );
}
