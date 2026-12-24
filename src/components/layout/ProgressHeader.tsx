"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils/cn";

import { PageHeader } from "./PageHeader";

const TABS = [
  { href: "/mastery", label: "Mapa" },
  { href: "/errors", label: "Errores" },
  { href: "/sessions", label: "Sesiones" },
];

/** Encabezado de las tres vistas de tu progreso, a un toque una de otra. */
export function ProgressHeader({ description }: { description: string }) {
  const pathname = usePathname();
  return (
    <>
      <PageHeader title="Progreso" description={description} />
      <nav
        aria-label="Tu progreso"
        className="-mt-4 mb-8 inline-flex w-full rounded-full border border-black/[0.06] bg-white/70 p-1 shadow-soft sm:w-auto"
      >
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex-1 rounded-full px-6 py-2.5 text-center text-[14px] font-semibold transition-colors sm:flex-none",
                active ? "bg-foreground text-background" : "text-ink-secondary hover:text-ink",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
