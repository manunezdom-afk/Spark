import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Cuando una pantalla todavía no tiene nada: qué habrá y cómo empezar. */
export function EmptyState({
  Icon,
  title,
  description,
  action,
}: {
  Icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-black/[0.06] bg-white/80 px-6 py-12 text-center shadow-soft">
      <span className="inline-flex h-16 w-16 items-center justify-center rounded-[22px] bg-gradient-spark text-white">
        <Icon className="h-7 w-7" strokeWidth={1.5} aria-hidden />
      </span>
      <h2 className="mt-5 text-balance text-[22px] font-semibold tracking-tight text-ink">{title}</h2>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-ink-secondary">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
