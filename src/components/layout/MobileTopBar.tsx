"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { User } from "lucide-react";

import { BrandOrb } from "@/components/brand/BrandOrb";
import { NovaPill } from "@/components/nova/NovaPill";

import { isFocusedRoute } from "./navigation";

export function MobileTopBar() {
  const pathname = usePathname();
  if (isFocusedRoute(pathname)) return null;

  return (
    <header className="sticky top-0 z-40 border-b border-black/[0.05] bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl md:hidden">
      <div className="flex h-14 items-center justify-between px-4">
        <Link href="/dashboard" className="flex items-center gap-2.5 text-[16px] font-semibold tracking-tight text-ink">
          <BrandOrb size="sm" />
          Spark
        </Link>
        <div className="flex items-center gap-2">
          <NovaPill variant="bar" className="h-10" />
          <Link
            href="/cuenta"
            aria-label="Tu cuenta"
            className="grid h-10 w-10 place-items-center rounded-full border border-black/[0.05] bg-surface-subtle text-ink-secondary"
          >
            <User className="h-[18px] w-[18px]" strokeWidth={1.5} />
          </Link>
        </div>
      </div>
    </header>
  );
}
