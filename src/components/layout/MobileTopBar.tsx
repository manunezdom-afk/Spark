"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { User } from "lucide-react";

import { BrandOrb } from "@/components/brand/BrandOrb";
import { useAskNova } from "@/components/nova/NovaAskProvider";
import { NovaMark } from "@/components/nova/NovaMark";

import { isFocusedRoute } from "./navigation";

export function MobileTopBar() {
  const pathname = usePathname();
  const askNova = useAskNova();
  if (isFocusedRoute(pathname)) return null;

  return (
    <header className="sticky top-0 z-40 border-b border-black/[0.05] bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl md:hidden">
      <div className="flex h-14 items-center justify-between px-4">
        <Link href="/dashboard" className="hit-area flex items-center gap-2.5 text-[17px] font-semibold tracking-tight text-ink">
          <BrandOrb size="sm" />
          Spark
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={askNova}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-nova/25 bg-white px-3.5 text-[14px] font-semibold text-ink"
          >
            <NovaMark size={16} />
            Nova
          </button>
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
