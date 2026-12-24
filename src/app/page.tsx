import Link from "next/link";

import { FOCUS_URL, KAIROS_URL } from "@/lib/spark/ecosystem";

import { BrandOrb } from "@/components/brand/BrandOrb";
import { SetupNotice } from "@/components/landing/SetupNotice";
import { SpotTheError } from "@/components/landing/SpotTheError";
import { StartNowButton } from "@/components/landing/StartNowButton";
import { MethodQuickCard } from "@/components/methods/MethodQuickCard";
import { HowItWorks } from "@/components/onboarding/HowItWorks";
import { Button } from "@/components/ui/button";

import { METHOD_ENGINES } from "@/modules/spark/engines/catalog";

export default function LandingPage() {
  const supabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
  const anthropic = Boolean(process.env.ANTHROPIC_API_KEY);
  if (!supabase || !anthropic) return <SetupNotice supabase={supabase} anthropic={anthropic} />;

  return (
    <div className="relative isolate overflow-x-clip">
      <div aria-hidden className="spark-aurora" />
      <header className="mx-auto flex h-20 max-w-6xl items-center justify-between px-5 md:px-8">
        <span className="flex items-center gap-2.5 text-[18px] font-semibold tracking-tight text-ink">
          <BrandOrb size="sm" />
          Spark
        </span>
        <Button asChild variant="outline">
          <Link href="/login">Entrar</Link>
        </Button>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-24 px-5 pb-20 pt-8 md:gap-32 md:px-8 md:pt-14">
        <section className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          <div>
            <h1 className="text-[48px] font-semibold leading-[0.98] tracking-[-0.045em] text-ink min-[400px]:text-[54px] sm:text-[80px] lg:text-[64px] xl:text-[74px]">
              No memorices.
              <br />
              <span className="text-brand-gradient">Entrena.</span>
            </h1>
            <p className="mt-6 max-w-lg text-[18px] leading-relaxed text-ink-secondary md:text-[20px]">
              Releer da la sensación de saber. Spark te pone a responder, defender y corregir lo que
              estudias, hasta que lo sepas de verdad.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
              <StartNowButton className="h-14 px-8 text-[17px]">Empezar ahora</StartNowButton>
              <span className="text-[15px] text-ink-secondary">Sin crear una cuenta.</span>
            </div>
          </div>
          <SpotTheError />
        </section>

        <section>
          <h2 className="max-w-2xl text-[34px] font-semibold leading-[1.08] tracking-tight text-ink md:text-[48px]">
            Seis maneras de poner a prueba lo que sabes
          </h2>
          <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-ink-secondary">
            Nova, la IA de Spark, cambia de papel en cada una: te pregunta, te discute, te engaña o
            se hace pasar por un niño de 10 años.
          </p>
          <div className="mt-9 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-3">
            {METHOD_ENGINES.map((engine, i) => (
              <MethodQuickCard key={engine} engine={engine} index={i} preview />
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-10 text-[34px] font-semibold leading-[1.08] tracking-tight text-ink md:text-[48px]">
            Cómo funciona
          </h2>
          <HowItWorks />
        </section>

        <section className="spark-hero rounded-[32px] px-6 py-12 text-white shadow-lift md:px-14 md:py-20">
          <h2 className="max-w-xl text-balance text-[34px] font-semibold leading-[1.08] tracking-tight md:text-[52px]">
            Escribe un tema y responde la primera pregunta
          </h2>
          <StartNowButton
            variant="outline"
            className="mt-8 h-14 border-transparent px-8 text-[17px] shadow-soft"
          >
            Empezar ahora
          </StartNowButton>
        </section>
      </main>

      <footer className="border-t border-black/[0.05]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-[14px] text-ink-secondary md:px-8">
          <p>Spark entrena. Kairos guarda tus apuntes. Focus organiza tu día.</p>
          <nav aria-label="La familia" className="flex gap-6 font-medium">
            <a href={KAIROS_URL} className="hover:text-ink">
              Kairos
            </a>
            <a href={FOCUS_URL} className="hover:text-ink">
              Focus
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
