"use client";

import { useState, type CSSProperties } from "react";
import { Bug, Check, X } from "lucide-react";

import { cn } from "@/lib/utils/cn";
import { hexToRgba } from "@/lib/utils/color";

import { getEngineTheme } from "@/modules/spark/engines/themes";

import { StartNowButton } from "./StartNowButton";

const SENTENCES = [
  "Las plantas fabrican su propio alimento con la luz del sol.",
  "Para eso toman agua del suelo y dióxido de carbono del aire.",
  "Casi todo lo que pesa un árbol seco salió de la tierra.",
  "En el proceso liberan oxígeno.",
];
const WRONG = 2;

/** Una muestra de «Cazar errores» que se juega en la portada, sin cuenta ni IA. */
export function SpotTheError() {
  const { accent, ink } = getEngineTheme("debugger");
  const [tried, setTried] = useState<number[]>([]);
  const found = tried.includes(WRONG);
  const missed = tried.filter((i) => i !== WRONG).length;

  return (
    <div className="rounded-[28px] border border-black/[0.06] bg-white p-5 shadow-lift sm:p-7">
      <div className="flex items-center gap-3">
        <span
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
          style={{ background: accent }}
        >
          <Bug className="h-5 w-5" strokeWidth={1.5} aria-hidden />
        </span>
        <div>
          <p className="text-[17px] font-semibold leading-tight tracking-tight text-ink">
            Una de estas frases es falsa
          </p>
          <p className="text-[14px] text-ink-secondary">Tócala.</p>
        </div>
      </div>

      <ul className="mt-5 flex flex-col gap-2">
        {SENTENCES.map((sentence, i) => {
          const checked = tried.includes(i) || found;
          const wrong = checked && i === WRONG;
          return (
            <li key={sentence}>
              <button
                type="button"
                disabled={checked}
                onClick={() => setTried([...tried, i])}
                className={cn(
                  "flex w-full items-start gap-3 rounded-2xl border-2 px-4 py-3 text-left text-[16px] leading-snug text-ink transition-colors",
                  !checked && "border-black/[0.06] hover:border-[var(--accent)]",
                  checked && !wrong && "border-transparent bg-surface-subtle text-ink-secondary",
                )}
                style={
                  {
                    "--accent": hexToRgba(accent, 0.55),
                    ...(wrong && { borderColor: accent, background: hexToRgba(accent, 0.07) }),
                  } as CSSProperties
                }
              >
                <span className="flex-1">{sentence}</span>
                {checked &&
                  (wrong ? (
                    <X className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.5} style={{ color: ink }} aria-label="Falsa" />
                  ) : (
                    <Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" strokeWidth={1.5} aria-label="Verdadera" />
                  ))}
              </button>
            </li>
          );
        })}
      </ul>

      <div aria-live="polite" className="mt-4 min-h-[24px]">
        {found ? (
          <div className="animate-fade-up">
            <p className="text-[16px] font-semibold text-ink">
              {missed === 0 ? "La cazaste a la primera." : "La encontraste."}
            </p>
            <p className="mt-1 text-[15px] leading-relaxed text-ink-secondary">
              La madera seca es casi toda carbono y oxígeno que el árbol sacó del dióxido de
              carbono del aire. De la tierra toma agua y unos pocos minerales.
            </p>
            <StartNowButton className="mt-5 w-full sm:w-auto">Ahora con lo que tú estudias</StartNowButton>
          </div>
        ) : (
          missed > 0 && (
            <p className="text-[15px] text-ink-secondary">
              Esa es verdadera. {missed === 1 ? "Piensa de dónde sale cada cosa." : "Ya casi."}
            </p>
          )
        )}
      </div>
    </div>
  );
}
