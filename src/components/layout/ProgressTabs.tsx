"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils/cn";

const TABS = [
  { href: "/mastery", label: "Mapa" },
  { href: "/errors", label: "Errores" },
  { href: "/sessions", label: "Sesiones" },
];

/** Las tres vistas de tu progreso, a un toque una de otra. */
export function ProgressTabs() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Tu progreso"
      className="mb-8 inline-flex w-full rounded-full border border-black/[0.06] bg-white/70 p-1 shadow-soft sm:w-auto"
    >
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex-1 rounded-full px-5 py-2 text-center text-[13px] font-semibold transition-colors sm:flex-none",
              active ? "bg-foreground text-background" : "text-ink-secondary hover:text-ink",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
