import type { ReactNode } from "react";

/**
 * Header unificado para todas las páginas internas.
 * Garantiza un mismo h1 (peso, tamaño, tracking, color) y subtítulo
 * en cualquier sección, evitando que cada página invente el suyo.
 *
 * Uso:
 *   <PageHeader title="Temas" description="..." action={<NewTopicDialog />} />
 */
export function PageHeader({
  title,
  description,
  action,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 md:mb-10">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 className="text-[32px] font-semibold leading-[1.1] tracking-tight text-ink md:text-[40px]">
          {title}
        </h1>
        {description && (
          <p className="max-w-2xl text-[15px] leading-relaxed text-ink-secondary">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}
