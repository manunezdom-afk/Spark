import type { ReactNode } from "react";

/** Una pregunta de la configuración, con su ayuda debajo. */
export function SetupSection({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="text-[19px] font-semibold tracking-tight text-ink">{title}</h2>
      {hint && <p className="mt-1 text-[14px] text-ink-secondary">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}
