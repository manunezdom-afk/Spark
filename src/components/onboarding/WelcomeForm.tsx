"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils/cn";
import { errorMessage, sendJson } from "@/lib/utils/request";

import { DateFields, EMPTY_DATE } from "@/components/account/DateFields";
import { BrandOrb } from "@/components/brand/BrandOrb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const IDEAS = ["Medicina", "Derecho", "Ingeniería", "Psicología", "Economía", "Voy en el colegio"];

/** Dos preguntas y a entrenar. El resto del perfil se completa en Cuenta. */
export function WelcomeForm({ name }: { name: string | null }) {
  const router = useRouter();
  const id = useId();
  const [career, setCareer] = useState("");
  const [date, setDate] = useState(EMPTY_DATE);
  const [busy, setBusy] = useState<"save" | "skip" | null>(null);

  const finish = async (kind: "save" | "skip") => {
    setBusy(kind);
    try {
      await sendJson(
        "PUT",
        "/api/user-context",
        kind === "save" ? { career, active_projects: [date] } : {},
      );
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
      setBusy(null);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-10">
      <form
        className="w-full max-w-xl animate-fade-up"
        onSubmit={(e) => {
          e.preventDefault();
          void finish("save");
        }}
      >
        <BrandOrb size="lg" />
        <h1 className="mt-7 text-[36px] font-semibold leading-[1.08] tracking-tight text-ink md:text-[48px]">
          {name ? `${name}, ¿qué` : "¿Qué"} <span className="text-brand-gradient">estudias?</span>
        </h1>
        <p className="mt-3 text-[16px] leading-relaxed text-ink-secondary">
          Nova usará ejemplos de tu mundo, no genéricos.
        </p>

        <Input
          aria-label="Qué estudias o en qué trabajas"
          autoFocus
          maxLength={160}
          placeholder="Tercer año de Enfermería"
          value={career}
          onChange={(e) => setCareer(e.target.value)}
          className="mt-7 h-14 rounded-2xl text-[18px]"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {IDEAS.map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => setCareer(idea)}
              className={cn(
                "h-10 rounded-full border px-4 text-[14px] font-medium transition-colors",
                career === idea
                  ? "border-spark bg-spark-soft text-ink"
                  : "border-black/[0.08] bg-white text-ink-secondary hover:border-spark/50 hover:text-ink",
              )}
            >
              {idea}
            </button>
          ))}
        </div>

        <fieldset className="mt-9">
          <Label asChild>
            <legend id={`${id}-date`} className="mb-1 text-[17px] font-semibold tracking-tight">
              ¿Tienes una prueba pronto?
            </legend>
          </Label>
          <p className="mb-3 text-[14px] text-ink-secondary">
            Opcional. Spark ajusta el plan a medida que se acerca.
          </p>
          <DateFields value={date} onChange={setDate} />
        </fieldset>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Button type="submit" variant="spark" size="lg" disabled={!career.trim() || busy !== null}>
            {busy === "save" ? "Guardando…" : "Empezar a entrenar"}
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Button>
          <Button type="button" variant="ghost" size="lg" disabled={busy !== null} onClick={() => void finish("skip")}>
            {busy === "skip" ? "Un momento…" : "Ahora no"}
          </Button>
        </div>
      </form>
    </main>
  );
}
