"use client";

import type { CSSProperties, ReactNode } from "react";

import { useCountUp } from "@/lib/utils/use-count-up";

import { ENGINE_LABELS } from "@/modules/spark/engines/catalog";
import { getEngineTheme } from "@/modules/spark/engines/themes";
import type { LearningEngine } from "@/modules/spark/types";

/** Un dato corto bajo el título: «8 min». */
export interface ResultChip {
  icon: ReactNode;
  text: string;
}

const RADIUS = 52;
const LENGTH = 2 * Math.PI * RADIUS;
const BURST = Array.from({ length: 12 }, (_, i) => i * 30);

/** La nota, en grande: el momento por el que valió la pena la sesión. */
export function ResultHero({
  engine,
  score,
  subject,
  chips,
}: {
  engine: LearningEngine;
  score: number;
  /** De qué se trató: los temas. */
  subject: string;
  chips: ResultChip[];
}) {
  const theme = getEngineTheme(engine);
  const shown = useCountUp(score);

  return (
    <header
      className="animate-scale-in rounded-[32px] p-7 text-white shadow-lift sm:p-9 md:p-10"
      style={{
        background: `repeating-radial-gradient(circle at 132px 50%, transparent 0 62px, rgba(255,255,255,0.09) 63px, transparent 64px), radial-gradient(circle at 100% 0%, rgba(255,255,255,0.20), transparent 42%), ${theme.coachGradient}`,
      }}
    >
      <div className="flex flex-col items-center gap-7 text-center md:flex-row md:gap-10 md:text-left">
        <div className="relative h-[168px] w-[168px] shrink-0" role="img" aria-label={`${score} de 100`}>
          {score >= 70 &&
            BURST.map((angle) => (
              <span
                key={angle}
                aria-hidden
                className="spark-burst"
                style={{ "--angle": `${angle}deg`, "--reach": "112px" } as CSSProperties}
              />
            ))}
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
            <circle cx="60" cy="60" r={RADIUS} fill="rgba(255,255,255,0.10)" stroke="rgba(255,255,255,0.28)" strokeWidth="9" />
            {shown > 0 && (
              <circle
                cx="60"
                cy="60"
                r={RADIUS}
                fill="none"
                stroke="#fff"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={LENGTH}
                strokeDashoffset={LENGTH * (1 - shown / 100)}
              />
            )}
          </svg>
          <span aria-hidden className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[60px] font-bold leading-none tracking-tighter">{shown}</span>
            <span className="mt-1 text-[13px] font-medium text-white/85">de 100</span>
          </span>
        </div>

        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 text-[14px] font-semibold text-white/90">
            <theme.Icon className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            {ENGINE_LABELS[engine]}
          </p>
          <h1 className="mt-2 text-balance text-[34px] font-semibold leading-[1.08] tracking-tight md:text-[46px]">
            {headline(score)}
          </h1>
          <p className="mt-2 text-[16px] leading-snug text-white/90 md:text-[17px]">{subject}</p>
          <ul className="mt-5 flex flex-wrap justify-center gap-2 md:justify-start">
            {chips.map(({ icon, text }) => (
              <li
                key={text}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[0.18] px-3.5 text-[13px] font-semibold"
              >
                {icon}
                {text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </header>
  );
}

function headline(score: number): string {
  if (score >= 85) return "Lo dominas";
  if (score >= 70) return "Vas muy bien";
  if (score >= 45) return "Ya tienes la base";
  return "Ahora sabes qué reforzar";
}
