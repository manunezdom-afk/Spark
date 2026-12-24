import { cn } from "@/lib/utils/cn";

import { BrandOrb } from "@/components/brand/BrandOrb";

/** Solo en desarrollo: faltan claves en `.env.local` y la app no puede arrancar. */
export function SetupNotice({ supabase, anthropic }: { supabase: boolean; anthropic: boolean }) {
  const rows = [
    { label: "Supabase", ready: supabase, keys: "NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY" },
    { label: "Anthropic", ready: anthropic, keys: "ANTHROPIC_API_KEY" },
  ];
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-5 py-12">
      <BrandOrb size="lg" />
      <div>
        <h1 className="text-[32px] font-semibold leading-tight tracking-tight text-ink">
          Faltan claves para iniciar Spark
        </h1>
        <p className="mt-2 text-[16px] leading-relaxed text-ink-secondary">
          Agrégalas en <code>.env.local</code>, en la raíz del proyecto, y vuelve a correr{" "}
          <code>npm run dev</code>. Ese archivo no se sube a git.
        </p>
      </div>
      <ul className="flex flex-col divide-y divide-black/[0.05] rounded-3xl border border-black/[0.06] bg-white/80 shadow-soft">
        {rows.map(({ label, ready, keys }) => (
          <li key={label} className="flex items-center justify-between gap-4 px-5 py-4">
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-ink">{label}</p>
              <p className="break-words text-[13px] text-ink-secondary">{keys}</p>
            </div>
            <span className={cn("shrink-0 text-[14px] font-semibold", ready ? "text-emerald-700" : "text-amber-700")}>
              {ready ? "Lista" : "Falta"}
            </span>
          </li>
        ))}
      </ul>
    </main>
  );
}
