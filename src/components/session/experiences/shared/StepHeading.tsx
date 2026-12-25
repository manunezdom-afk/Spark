import type { ReactNode } from "react";

/** Qué toca hacer en este paso, en grande, y cómo. */
export function StepHeading({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <>
      <h1 className="text-balance text-[24px] font-semibold leading-[1.15] tracking-tight text-ink md:text-[32px]">
        {title}
      </h1>
      {children && (
        <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-ink-secondary md:text-[16px]">
          {children}
        </p>
      )}
    </>
  );
}
