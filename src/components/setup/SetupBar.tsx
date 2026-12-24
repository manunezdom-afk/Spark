import type { ReactNode } from "react";

/** Lo elegido y el botón de empezar, siempre a la vista al pie de la pantalla. */
export function SetupBar({
  title,
  detail,
  children,
}: {
  title: string;
  detail: string;
  /** El botón. */
  children: ReactNode;
}) {
  return (
    <div className="sticky bottom-[calc(74px+env(safe-area-inset-bottom))] z-30 mt-2 md:bottom-6">
      <div className="flex items-center gap-4 rounded-[28px] border border-black/[0.08] bg-white/95 p-2.5 pl-5 shadow-lift backdrop-blur-xl">
        <p className="min-w-0 flex-1 leading-tight" aria-live="polite">
          <span className="line-clamp-2 text-[15px] font-semibold leading-tight text-ink">{title}</span>
          <span className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-ink-secondary">{detail}</span>
        </p>
        {children}
      </div>
    </div>
  );
}
