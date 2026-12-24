"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, LogOut, User, Zap } from "lucide-react";

import { isAnonymousUser, useSparkAuth } from "@/lib/auth/session";
import { FOCUS_URL, KAIROS_URL } from "@/lib/spark/ecosystem";
import { cn } from "@/lib/utils/cn";

import { SignOutButton } from "@/components/account/SignOutButton";
import { BrandOrb } from "@/components/brand/BrandOrb";
import { useAskNova } from "@/components/nova/NovaAskProvider";
import { NovaMark } from "@/components/nova/NovaMark";

import { isActiveSection, isFocusedRoute, SIDEBAR_NAV, TRAIN_HREF } from "./navigation";

export function Sidebar() {
  const pathname = usePathname();
  const { user } = useSparkAuth();
  const guest = isAnonymousUser(user);
  const askNova = useAskNova();

  return (
    <aside className="scrollbar-thin sticky top-0 hidden h-screen w-[244px] shrink-0 flex-col overflow-y-auto border-r border-black/[0.04] bg-surface-subtle/60 md:flex">
      {/* Brand header */}
      <div className="px-5 h-[68px] flex items-center gap-3">
        <BrandOrb size="sm" />
        <div className="min-w-0">
          <div className="text-[16px] font-semibold tracking-tight leading-none text-ink">
            Spark
          </div>
          <div className="text-[11px] text-ink-tertiary mt-1 leading-none font-medium tracking-tight">
            Focus OS
          </div>
        </div>
      </div>

      {/* Entrenar: lo que se viene a hacer aquí */}
      <div className="flex flex-col gap-2 px-3 pb-4 pt-1">
        <Link
          href={TRAIN_HREF}
          aria-current={pathname === TRAIN_HREF ? "page" : undefined}
          className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-gradient-spark text-[15px] font-semibold text-white shadow-[0_6px_20px_rgba(217,84,30,0.28)] transition-all duration-200 hover:-translate-y-px hover:shadow-[0_10px_26px_rgba(217,84,30,0.34)] active:scale-[0.985]"
        >
          <Zap className="h-4 w-4" strokeWidth={1.5} fill="currentColor" />
          Entrenar
        </Link>
        {!isFocusedRoute(pathname) && (
          <button
            type="button"
            onClick={askNova}
            className="group flex h-11 items-center gap-2.5 rounded-2xl border border-nova/20 bg-white/80 px-3 text-left text-[14px] font-medium text-ink transition-colors hover:border-nova/40 hover:bg-white"
          >
            <NovaMark size={16} />
            <span className="flex-1">Pregúntale a Nova</span>
            <kbd className="rounded-md border border-black/[0.08] bg-surface-subtle px-1.5 py-0.5 font-sans text-[12px] text-ink-secondary">
              N
            </kbd>
          </button>
        )}
      </div>

      <nav aria-label="Secciones" className="flex flex-1 flex-col gap-1 px-3 py-1">
        {SIDEBAR_NAV.map((item) => {
          const active = isActiveSection(item, pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] transition-all duration-150",
                active
                  ? "bg-white font-semibold text-ink shadow-soft"
                  : "text-ink-secondary hover:bg-white/60 hover:text-ink",
              )}
            >
              {active && (
                <span
                  aria-hidden
                  className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-spark"
                />
              )}
              <item.Icon
                className={cn(
                  "h-[17px] w-[17px] shrink-0 transition-colors",
                  active ? "text-spark-deep" : "text-ink-tertiary group-hover:text-ink-secondary",
                )}
                strokeWidth={1.5}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Ecosystem footer */}
      <div className="px-3 pb-3 mt-2">
        <div className="text-[11px] font-medium text-ink-tertiary mb-1.5 px-2 tracking-tight">
          Familia
        </div>
        <div className="flex flex-col gap-0.5">
          <EcosystemLink href={KAIROS_URL} label="Kairos" sub="Notas" dot="#A78BFA" />
          <EcosystemLink href={FOCUS_URL} label="Focus" sub="Tu día, en el iPhone" dot="#5DD2A8" />
        </div>
      </div>

      {/* Guest mode banner */}
      {guest && (
        <div className="mx-3 mb-2 rounded-xl border border-spark/25 bg-spark-soft p-3">
          <p className="text-[12px] font-semibold text-ink leading-snug">
            Modo invitado
          </p>
          <p className="mt-1 text-[12px] leading-snug text-ink-secondary">
            Tu progreso vive solo en este navegador.{" "}
            <Link
              href="/login"
              className="font-semibold text-spark-deep hover:underline underline-offset-2"
            >
              Crea una cuenta
            </Link>{" "}
            para no perderlo.
          </p>
        </div>
      )}

      {/* Account */}
      <div className="px-3 py-3 border-t border-black/[0.04] flex flex-col gap-0.5">
        <Link
          href="/cuenta"
          className={cn(
            "flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] transition-colors",
            pathname === "/cuenta"
              ? "bg-white text-ink shadow-soft font-medium"
              : "text-ink-secondary hover:text-ink hover:bg-white/60"
          )}
        >
          <User className="w-4 h-4 shrink-0 text-ink-tertiary" strokeWidth={1.5} />
          <span className="truncate">
            {guest ? "Invitado" : (user?.email ?? "Cuenta")}
          </span>
        </Link>
        <SignOutButton className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13px] text-ink-secondary transition-colors hover:bg-white/60 hover:text-ink">
          <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          {guest ? "Salir" : "Cerrar sesión"}
        </SignOutButton>
      </div>
    </aside>
  );
}

function EcosystemLink({
  href,
  label,
  sub,
  dot,
}: {
  href: string;
  label: string;
  sub: string;
  dot: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-center gap-2 rounded-lg px-2 py-1.5 text-[12px] transition-colors hover:bg-white/60"
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ background: dot }}
      />
      <span className="font-medium text-ink-secondary group-hover:text-ink">
        {label}
      </span>
      <span className="text-ink-tertiary text-[11px] flex-1 truncate">
        {sub}
      </span>
      <ExternalLink className="h-2.5 w-2.5 text-ink-tertiary opacity-0 transition-opacity group-hover:opacity-100" />
    </a>
  );
}
