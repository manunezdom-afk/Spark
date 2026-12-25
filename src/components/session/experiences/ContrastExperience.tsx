"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Check, ChevronDown, Quote, X } from "lucide-react";

import { cn } from "@/lib/utils/cn";
import { hexToRgba } from "@/lib/utils/color";
import { useDraft } from "@/lib/utils/use-draft";

import { Button } from "@/components/ui/button";
import { RichText } from "@/components/ui/rich-text";

import {
  buildContrastReport,
  conceptOf,
  countRight,
  parseContrastReport,
  type Side,
} from "@/modules/spark/contrast";
import { getEngineTheme } from "@/modules/spark/engines/themes";
import { readContrast } from "@/modules/spark/progress";
import type {
  ContrastPayload,
  SparkLearningSession,
  SparkSessionTurn,
  TopicInfo,
} from "@/modules/spark/types";

import { useSessionEngine } from "../useSessionEngine";
import { AnswerBox } from "./shared/AnswerBox";
import { ChallengeCard } from "./shared/ChallengeCard";
import { MethodStage } from "./shared/MethodStage";
import { PendingReply } from "./shared/PendingReply";

const theme = getEngineTheme("contrast");
const SIDES: Side[] = ["a", "b"];

/** Comparar: decidir de cuál de las dos ideas es cada caso y decir qué las separa. */
export function ContrastExperience({
  session,
  topics,
  initialTurns,
}: {
  session: SparkLearningSession;
  topics: TopicInfo[];
  initialTurns: SparkSessionTurn[];
}) {
  const engine = useSessionEngine({ session, initialTurns });
  const { briefing, report, verdict } = readContrast(engine.turns);
  const [draftPicks, setDraftPicks] = useDraftPicks(session.id, briefing?.cases.length ?? 0);
  // La última decisión se queda en pantalla, con su porqué, hasta que siga.
  const [reviewing, setReviewing] = useState(false);

  // Una vez enviado, el informe manda: así se ve igual al volver a entrar.
  const sent = report && briefing ? parseContrastReport(report, briefing) : null;
  const picks = sent?.picks ?? draftPicks;
  const total = briefing?.cases.length ?? 0;
  const index = reviewing ? picks.length - 1 : picks.length;
  const deciding = !sent && index < total;

  return (
    <MethodStage
      session={session}
      topics={topics}
      engine={engine}
      finished={verdict !== null}
      phases={{
        labels: ["Decidir", "La diferencia"],
        current: verdict ? 2 : deciding ? 0 : 1,
        badge: briefing && picks.length ? `${countRight(briefing, picks)} de ${picks.length} bien` : null,
      }}
    >
      {briefing && (
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_300px] lg:gap-8">
          <div className="flex min-w-0 flex-col gap-5">
            <div data-active className="flex scroll-mt-32 flex-col gap-5">
              {deciding ? (
                <CaseCard
                  briefing={briefing}
                  index={index}
                  pick={reviewing ? picks[index] : null}
                  onPick={(side) => {
                    setDraftPicks([...draftPicks, side]);
                    setReviewing(true);
                  }}
                  onNext={() => setReviewing(false)}
                />
              ) : sent ? (
                <>
                  <ChallengeCard engine="contrast" label="Lo que las separa">
                    <Difference text={briefing.difference} />
                    <p className="mt-4 text-[13px] font-semibold text-ink-secondary">Tú dijiste</p>
                    <p
                      className="mt-1 whitespace-pre-wrap border-l-2 pl-3 text-[15px] leading-relaxed text-ink-secondary"
                      style={{ borderColor: theme.accent }}
                    >
                      {sent.difference}
                    </p>
                  </ChallengeCard>
                  {verdict ? (
                    <ChallengeCard engine="contrast" label="Corrección de Nova">
                      <RichText text={verdict} className="text-[15px] text-ink-secondary" />
                    </ChallengeCard>
                  ) : (
                    engine.status === "streaming" && (
                      <PendingReply
                        engine="contrast"
                        answer={null}
                        streamingText={engine.streamingText}
                        label="Nova está corrigiendo tu diferencia…"
                      />
                    )
                  )}
                </>
              ) : (
                <ChallengeCard engine="contrast" label="Ahora, la diferencia">
                  <h2 className="text-[20px] font-semibold leading-snug tracking-tight text-ink md:text-[23px]">
                    ¿Qué separa siempre a «{briefing.concept_a}» de «{briefing.concept_b}»?
                  </h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink-secondary">
                    Piensa en qué te fijaste para decidir. Con esa regla deberías resolver cualquier caso.
                  </p>
                  <AnswerBox
                    engine="contrast"
                    draftKey={`${session.id}:diferencia`}
                    label="En una o dos frases, con tus palabras"
                    placeholder={`«${briefing.concept_a}» es cuando… En cambio, «${briefing.concept_b}»…`}
                    cta="Enviar"
                    busy={engine.status === "streaming"}
                    onSubmit={async (difference) => {
                      const ok = await engine.send(buildContrastReport(briefing, { picks, difference }));
                      if (ok) setDraftPicks([]);
                      return ok;
                    }}
                  />
                </ChallengeCard>
              )}
            </div>

            {/* Mientras busca la diferencia los necesita a la vista; después, plegados. */}
            {!deciding && <CaseList briefing={briefing} picks={picks} folded={sent !== null} />}
          </div>

          <aside className="hidden lg:sticky lg:top-36 lg:block">
            <Scales briefing={briefing} picks={picks} />
          </aside>
        </div>
      )}
    </MethodStage>
  );
}

/** Lo que lleva decidido, sin enviar: no se pierde aunque cierre la app. */
function useDraftPicks(sessionId: string, total: number): [Side[], (picks: Side[]) => void] {
  const [raw, setRaw] = useDraft(`${sessionId}:casos`, { keep: "device" });
  const picks = useMemo(
    () => [...raw].filter((c): c is Side => c === "a" || c === "b").slice(0, total),
    [raw, total],
  );
  return [picks, (next) => setRaw(next.join(""))];
}

function CaseCard({
  briefing,
  index,
  pick,
  onPick,
  onNext,
}: {
  briefing: ContrastPayload;
  index: number;
  /** Lo que eligió; null mientras no decide. */
  pick: Side | null;
  onPick: (side: Side) => void;
  onNext: () => void;
}) {
  const { text, answer, why } = briefing.cases[index];
  const last = index === briefing.cases.length - 1;
  return (
    <ChallengeCard
      key={index}
      engine="contrast"
      label={`Caso ${index + 1} de ${briefing.cases.length}`}
    >
      <h2 className="text-[20px] font-semibold leading-snug tracking-tight text-ink md:text-[23px]">
        {text}
      </h2>
      <p className="mt-5 text-[13px] font-semibold text-ink-secondary">¿De cuál de las dos es?</p>
      <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
        {SIDES.map((side) => {
          const right = pick !== null && side === answer;
          const wrong = pick === side && side !== answer;
          return (
            <button
              key={side}
              type="button"
              disabled={pick !== null}
              aria-pressed={pick === side}
              onClick={() => onPick(side)}
              className={cn(
                "flex min-h-[60px] items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-3 text-left text-[16px] font-semibold leading-snug text-ink transition-all duration-200 ease-spring",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                pick === null && "hover:-translate-y-0.5 hover:shadow-soft active:scale-[0.99]",
                right && "border-emerald-300 bg-emerald-50 text-emerald-900",
                wrong && "border-rose-300 bg-rose-50 text-rose-900",
                pick !== null && !right && !wrong && "opacity-60",
              )}
              style={pick === null ? { borderColor: hexToRgba(theme.accent, 0.3) } : undefined}
            >
              {conceptOf(briefing, side)}
              {right && <Check className="h-5 w-5 shrink-0" strokeWidth={1.5} aria-hidden />}
              {wrong && <X className="h-5 w-5 shrink-0" strokeWidth={1.5} aria-hidden />}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        {pick !== null && (
          <div className="engine-card-rise mt-5">
            <p className="text-[15px] leading-relaxed text-ink-secondary">
              <strong
                className={cn("font-semibold", pick === answer ? "text-emerald-700" : "text-rose-700")}
              >
                {pick === answer ? "Bien. " : `Es «${conceptOf(briefing, answer)}». `}
              </strong>
              {why}
            </p>
            <div className="mt-4 flex sm:justify-end">
              <Button
                autoFocus
                onClick={onNext}
                className="w-full text-white sm:w-auto"
                style={{ background: theme.coachGradient }}
              >
                {last ? "Decir la diferencia" : "Siguiente caso"}
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            </div>
          </div>
        )}
      </div>
    </ChallengeCard>
  );
}

function Difference({ text }: { text: string }) {
  return (
    <blockquote className="flex gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 md:p-5">
      <Quote className="mt-1 h-5 w-5 shrink-0 text-emerald-700" strokeWidth={1.5} aria-hidden />
      <p className="text-[18px] font-semibold leading-snug tracking-tight text-ink md:text-[20px]">
        {text}
      </p>
    </blockquote>
  );
}

/** Los casos ya decididos, con lo que delataba a cada uno. */
function CaseList({
  briefing,
  picks,
  folded,
}: {
  briefing: ContrastPayload;
  picks: Side[];
  folded: boolean;
}) {
  const list = (
    <ol className="flex flex-col gap-2.5">
      {briefing.cases.map(({ text, answer, why }, i) => {
        const right = picks[i] === answer;
        return (
          <li
            key={i}
            className={cn(
              "rounded-2xl border bg-white/90 p-4",
              right ? "border-black/[0.06]" : "border-rose-200",
            )}
          >
            <p
              className={cn(
                "mb-1 flex items-start gap-1.5 text-[13px] font-semibold",
                right ? "text-emerald-700" : "text-rose-700",
              )}
            >
              {right ? (
                <Check className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
              ) : (
                <X className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
              )}
              {conceptOf(briefing, answer)}
              {!right && " · elegiste la otra"}
            </p>
            <p className="text-[15px] leading-relaxed text-ink">{text}</p>
            <p className="mt-1 text-[14px] leading-relaxed text-ink-secondary">{why}</p>
          </li>
        );
      })}
    </ol>
  );
  if (!folded) return list;
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl border border-black/[0.06] bg-white/70 px-4 py-3 transition-colors hover:bg-white [&::-webkit-details-marker]:hidden">
        <span className="shrink-0 text-[12px] font-semibold" style={{ color: theme.ink }}>
          Los casos
        </span>
        <span className="flex-1 text-[13px] text-ink-secondary">
          Decidiste bien {countRight(briefing, picks)} de {briefing.cases.length}
        </span>
        <ChevronDown
          className="h-4 w-4 shrink-0 text-ink-tertiary transition-transform group-open:rotate-180"
          strokeWidth={1.5}
          aria-hidden
        />
      </summary>
      <div className="mt-2.5">{list}</div>
    </details>
  );
}

/** Cada caso cae en el platillo de su idea; en rojo, los que se confundieron. */
function Scales({ briefing, picks }: { briefing: ContrastPayload; picks: Side[] }) {
  return (
    <div className="glass-card rounded-3xl p-5">
      <div className="grid grid-cols-2 gap-3">
        {SIDES.map((side) => (
          <div
            key={side}
            className="flex min-h-[190px] flex-col rounded-2xl border p-3"
            style={{
              borderColor: hexToRgba(theme.accent, 0.2),
              background: hexToRgba(theme.accent, 0.05),
            }}
          >
            <p className="break-words text-[13px] font-semibold leading-tight" style={{ color: theme.ink }}>
              {conceptOf(briefing, side)}
            </p>
            <ul className="mt-auto flex flex-wrap-reverse gap-1.5 pt-3">
              {picks.map((pick, i) =>
                briefing.cases[i].answer === side ? (
                  <li
                    key={i}
                    className={cn(
                      "engine-bubble-rise inline-flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-semibold text-white",
                      pick === side ? "bg-emerald-600" : "bg-rose-500",
                    )}
                  >
                    <span className="sr-only">{pick === side ? "Bien, caso " : "Confundido, caso "}</span>
                    {i + 1}
                  </li>
                ) : null,
              )}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[13px] leading-relaxed text-ink-secondary">
        {picks.length === 0
          ? "Cada caso cae en el lado de su idea."
          : "En verde, los que decidiste bien. En rojo, los que se te confundieron."}
      </p>
    </div>
  );
}
