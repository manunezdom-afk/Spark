"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Zap } from "lucide-react";

import { cn } from "@/lib/utils/cn";

import {
  isActiveSection,
  isFocusedRoute,
  MOBILE_NAV_LEFT,
  MOBILE_NAV_RIGHT,
  TRAIN_HREF,
  type NavItem,
} from "./navigation";

/** Va dentro de `main` y pegada abajo, así el contenido nunca queda tapado. */
export function MobileNav() {
  const pathname = usePathname();
  if (isFocusedRoute(pathname)) return null;

  return (
    <nav
      aria-label="Secciones"
      className="sticky bottom-0 z-40 mt-auto border-t border-black/[0.05] bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-px h-px bg-gradient-spark opacity-50"
      />
      <div className="grid h-[62px] grid-cols-5">
        {MOBILE_NAV_LEFT.map((item) => (
          <NavLink key={item.href} item={item} active={isActiveSection(item, pathname)} />
        ))}
        <Link
          href={TRAIN_HREF}
          aria-current={pathname === TRAIN_HREF ? "page" : undefined}
          className="flex flex-col items-center justify-end gap-1 pb-2 text-[11px] font-semibold leading-none text-ink"
        >
          <span className="-mt-5 grid h-12 w-12 place-items-center rounded-full border-4 border-white bg-gradient-spark text-white shadow-[0_6px_18px_rgba(217,84,30,0.35)]">
            <Zap className="h-5 w-5" strokeWidth={1.5} fill="currentColor" />
          </span>
          Entrenar
        </Link>
        {MOBILE_NAV_RIGHT.map((item) => (
          <NavLink key={item.href} item={item} active={isActiveSection(item, pathname)} />
        ))}
      </div>
    </nav>
  );
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-col items-center justify-end gap-1.5 pb-2 text-[11px] font-medium leading-none transition-colors",
        active ? "text-ink" : "text-ink-tertiary",
      )}
    >
      <item.Icon className={cn("h-5 w-5", active && "text-spark-deep")} strokeWidth={1.5} />
      {item.label}
    </Link>
  );
}
