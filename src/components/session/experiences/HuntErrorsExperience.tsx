"use client";

import { useMemo, useState } from "react";
import { Check, ScanSearch, Send, X } from "lucide-react";

import { cn } from "@/lib/utils/cn";
import { hexToRgba } from "@/lib/utils/color";
import { useDraft } from "@/lib/utils/use-draft";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RichText } from "@/components/ui/rich-text";

import { getEngineTheme } from "@/modules/spark/engines/themes";
import {
  buildHuntReport,
  gradeHunt,
  parseHuntReport,
  splitSentences,
  type HuntMark,
  type HuntResult,
  type SentenceVerdict,
} from "@/modules/spark/hunt";
import { readHunt } from "@/modules/spark/progress";
import type {
  DebuggerError,
  SparkLearningSession,
  SparkSessionTurn,
  TopicInfo,
} from "@/modules/spark/types";

import { useSessionEngine } from "../useSessionEngine";
import { ChallengeCard } from "./shared/ChallengeCard";
import { MethodStage } from "./shared/MethodStage";
import { PendingReply } from "./shared/PendingReply";

const theme = getEngineTheme("debugger");

const SENTENCE_STYLES: Record<SentenceVerdict, string> = {
  caught: "bg-emerald-100 text-emerald-900 decoration-emerald-600 underline underline-offset-4",
  missed:
    "bg-rose-100 text-rose-900 decoration-rose-500 underline decoration-dashed underline-offset-4",
  false_alarm: "bg-amber-100 text-amber-900",
  clean: "",
};

/** Cazar errores: marcar en el texto las oraciones equivocadas. */
export function HuntErrorsExperience({
  session,
  topics,
  initialTurns,
}: {
  session: SparkLearningSession;
  topics: TopicInfo[];
  initialTurns: SparkSessionTurn[];
}) {
  const engine = useSessionEngine({ session, initialTurns });
  const { briefing, report, verdict } = readHunt(engine.turns);
  const sentences = useMemo(
    () => splitSentences(briefing?.text_with_errors ?? ""),
    [briefing?.text_with_errors],
  );
  const errors = briefing?.errors ?? [];
  const [draftMarks, setDraftMarks] = useDraftMarks(session.id);
  const [sending, setSending] = useState(false);

  // Una vez enviada, la revisión manda: así se ve igual al volver a entrar.
  const marks = report ? parseHuntReport(report, sentences) : draftMarks;
  const result = report ? gradeHunt(sentences, errors, marks) : null;
  const busy = engine.status === "streaming" || sending;

  const toggle = (sentence: number) =>
    setDraftMarks(
      draftMarks.some((m) => m.sentence === sentence)
        ? draftMarks.filter((m) => m.sentence !== sentence)
        : [...draftMarks, { sentence, reason: "" }].sort((a, b) => a.sentence - b.sentence),
    );

  const submit = async () => {
    setSending(true);
    if (await engine.send(buildHuntReport(sentences, draftMarks))) setDraftMarks([]);
    setSending(false);
  };

  // En el teléfono van bajo el texto; en pantallas anchas, al lado.
  const notes = !result && marks.length > 0 && (
    <MarkNotes
      marks={marks}
      sentences={sentences}
      disabled={busy}
      onRemove={toggle}
      onReason={(sentence, reason) =>
        setDraftMarks(draftMarks.map((m) => (m.sentence === sentence ? { ...m, reason } : m)))
      }
    />
  );

  return (
    <MethodStage
      session={session}
      topics={topics}
      engine={engine}
      finished={verdict !== null}
      phases={{
        labels: ["Leer y marcar", "Corrección"],
        current: verdict ? 2 : report ? 1 : 0,
        badge: result
          ? `${result.caught} de ${errors.length} encontrados`
          : `${marks.length} ${marks.length === 1 ? "marcada" : "marcadas"}`,
      }}
    >
      {briefing && (
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_320px] lg:gap-8">
          {/* Al enviar se ve primero tu texto corregido; el veredicto llega
              después, abajo, sin mover la página mientras lees. */}
          <div
            data-active={verdict ? undefined : ""}
            className="flex min-w-0 scroll-mt-32 flex-col gap-5"
          >
            <ChallengeCard
              engine="debugger"
              label={
                result
                  ? "Tu texto corregido"
                  : `Hay ${errors.length} errores escondidos en este texto`
              }
            >
              {!result && (
                <p className="mb-4 text-[14px] leading-relaxed text-ink-secondary">
                  Toca las oraciones que dicen algo falso. Si puedes, anota por qué.
                </p>
              )}
              <div
                className="relative overflow-hidden rounded-2xl border bg-white/70 p-4 md:p-6"
                style={
                  {
                    borderColor: hexToRgba(theme.accent, 0.2),
                    "--engine-accent": theme.accent,
                    "--engine-accent-soft": hexToRgba(theme.accent, 0.1),
                  } as React.CSSProperties
                }
              >
                <span aria-hidden className="engine-grid-bg opacity-60" />
                {!result && <span aria-hidden className="engine-scanline" />}
                <p className="relative text-[16px] leading-[2] text-ink">
                  {sentences.map((text, i) =>
                    result ? (
                      <span
                        key={i}
                        className={cn("box-decoration-clone rounded-md px-1 py-0.5", SENTENCE_STYLES[result.sentences[i]])}
                      >
                        {text}{" "}
                      </span>
                    ) : (
                      <MarkableSentence
                        key={i}
                        text={text}
                        marked={marks.some((m) => m.sentence === i)}
                        disabled={busy}
                        onToggle={() => toggle(i)}
                      />
                    ),
                  )}
                </p>
              </div>
              {result ? (
                <Legend result={result} />
              ) : (
                <>
                <div className="mt-5 lg:hidden">{notes}</div>
                <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
                  {marks.length === 0 && (
                    <Button variant="ghost" disabled={busy} onClick={() => void submit()}>
                      No encuentro ninguno
                    </Button>
                  )}
                  <Button
                    disabled={busy || marks.length === 0}
                    onClick={() => void submit()}
                    className="text-white"
                    style={{ background: theme.coachGradient }}
                  >
                    <Send className="h-4 w-4" strokeWidth={1.5} />
                    {busy
                      ? "Enviando…"
                      : marks.length
                        ? `Enviar mi revisión (${marks.length})`
                        : "Enviar mi revisión"}
                  </Button>
                </div>
                </>
              )}
            </ChallengeCard>

            {result && <ErrorList errors={errors} found={result.found} />}

            {verdict ? (
              <ChallengeCard engine="debugger" label="Veredicto de Nova">
                <RichText text={verdict} className="text-[15px] text-ink-secondary" />
              </ChallengeCard>
            ) : (
              report &&
              engine.status === "streaming" && (
                <PendingReply
                  engine="debugger"
                  answer={null}
                  streamingText={engine.streamingText}
                  label="Nova está escribiendo su veredicto…"
                />
              )
            )}
          </div>

          <aside className="hidden flex-col gap-4 lg:sticky lg:top-36 lg:flex">
            <Radar marks={marks} total={sentences.length} />
            {notes}
          </aside>
        </div>
      )}
    </MethodStage>
  );
}

/** Marcas sin enviar: se guardan para no perderlas si la página se recarga. */
function useDraftMarks(sessionId: string): [HuntMark[], (marks: HuntMark[]) => void] {
  const [raw, setRaw] = useDraft(`${sessionId}:marcas`);
  const marks = useMemo<HuntMark[]>(() => {
    try {
      return raw ? (JSON.parse(raw) as HuntMark[]) : [];
    } catch {
      return [];
    }
  }, [raw]);
  return [marks, (next) => setRaw(next.length ? JSON.stringify(next) : "")];
}

// Es un `span` y no un `button` porque una oración larga tiene que seguir
// fluyendo dentro del párrafo, y los botones se dibujan como un bloque.
function MarkableSentence({
  text,
  marked,
  disabled,
  onToggle,
}: {
  text: string;
  marked: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <span
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-pressed={marked}
        aria-disabled={disabled}
        onClick={disabled ? undefined : onToggle}
        onKeyDown={(e) => {
          if (disabled || (e.key !== "Enter" && e.key !== " ")) return;
          e.preventDefault();
          onToggle();
        }}
        // El borde transparente llega hasta la línea vecina: entre dos líneas
        // también se marca.
        className={cn(
          "cursor-pointer rounded-[12px/16px] border-y-4 border-transparent box-decoration-clone bg-clip-padding px-1 py-0.5 transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          !marked && "hover:bg-black/[0.05]",
        )}
        style={
          marked
            ? {
                backgroundColor: hexToRgba(theme.accent, 0.18),
                boxShadow: `inset 0 -2px 0 ${theme.accent}`,
              }
            : undefined
        }
      >
        {text}
      </span>{" "}
    </>
  );
}

function Legend({ result }: { result: HuntResult }) {
  const items = [
    { label: "Encontrados", value: result.caught, dot: "bg-emerald-500" },
    { label: "Se te escaparon", value: result.missed, dot: "bg-rose-500" },
    { label: "Falsas alarmas", value: result.falseAlarms, dot: "bg-amber-500" },
  ];
  return (
    <dl className="mt-5 grid grid-cols-3 gap-2">
      {items.map((item) => (
        <div key={item.label} className="rounded-2xl border border-black/[0.06] bg-white p-3">
          <dt className="flex items-start gap-1.5 text-[12px] leading-tight text-ink-secondary">
            <span className={cn("mt-1 h-2 w-2 shrink-0 rounded-full", item.dot)} />
            {item.label}
          </dt>
          <dd className="mt-1 text-[24px] font-semibold text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ErrorList({ errors, found }: { errors: DebuggerError[]; found: boolean[] }) {
  return (
    <ol className="flex flex-col gap-3">
      {errors.map((error, i) => (
        <li
          key={error.id}
          className={cn(
            "engine-card-rise rounded-2xl border bg-white/90 p-4 md:p-5",
            found[i] ? "border-emerald-200" : "border-rose-200",
          )}
        >
          <p
            className={cn(
              "mb-2 inline-flex items-center gap-1.5 text-[13px] font-semibold",
              found[i] ? "text-emerald-700" : "text-rose-700",
            )}
          >
            {found[i] ? (
              <Check className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <X className="h-4 w-4" strokeWidth={1.5} />
            )}
            Error {i + 1} · {found[i] ? "lo encontraste" : "se te escapó"}
          </p>
          {error.position_hint && (
            <p className="text-[14px] leading-relaxed text-ink-secondary">
              Decía: <span className="line-through decoration-rose-400">{error.position_hint}</span>
            </p>
          )}
          <p className="mt-1 text-[15px] font-medium leading-relaxed text-ink">
            {error.correct_version}
          </p>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-secondary">{error.explanation}</p>
        </li>
      ))}
    </ol>
  );
}

function MarkNotes({
  marks,
  sentences,
  disabled,
  onRemove,
  onReason,
}: {
  marks: HuntMark[];
  sentences: string[];
  disabled: boolean;
  onRemove: (sentence: number) => void;
  onReason: (sentence: number, reason: string) => void;
}) {
  return (
    <ul className="flex flex-col gap-2.5">
      {marks.map(({ sentence, reason }) => (
        <li
          key={sentence}
          className="engine-card-rise rounded-2xl border bg-white/90 p-3.5"
          style={{ borderColor: hexToRgba(theme.accent, 0.22) }}
        >
          <div className="flex items-start gap-2">
            <p className="line-clamp-2 flex-1 text-[13px] leading-relaxed text-ink">
              {sentences[sentence]}
            </p>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onRemove(sentence)}
              aria-label="Quitar esta marca"
              className="-m-1.5 rounded-full p-1.5 text-ink-tertiary transition-colors hover:bg-black/[0.05] hover:text-ink"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
          <Input
            value={reason}
            disabled={disabled}
            maxLength={300}
            onChange={(e) => onReason(sentence, e.target.value)}
            placeholder="¿Qué debería decir? (opcional)"
            aria-label="Por qué está mal esta oración"
            className="mt-2 h-10 text-[16px] md:text-[13px]"
          />
        </li>
      ))}
    </ul>
  );
}

/** Cada marca aparece en el radar según su lugar en el texto. */
function Radar({ marks, total }: { marks: HuntMark[]; total: number }) {
  const { accent } = theme;
  const line = hexToRgba(accent, 0.18);
  return (
    <div className="glass-card flex flex-col items-center rounded-3xl p-5">
      <div
        aria-hidden
        className="relative h-40 w-40 overflow-hidden rounded-full border"
        style={{ borderColor: hexToRgba(accent, 0.35), background: hexToRgba(accent, 0.05) }}
      >
        {["inset-5", "inset-10", "inset-[60px]"].map((inset) => (
          <span
            key={inset}
            className={cn("absolute rounded-full border border-dashed", inset)}
            style={{ borderColor: line }}
          />
        ))}
        <span className="absolute inset-x-0 top-1/2 h-px" style={{ background: line }} />
        <span className="absolute inset-y-0 left-1/2 w-px" style={{ background: line }} />
        <span
          className="absolute inset-0 animate-[spin_4s_linear_infinite] rounded-full"
          style={{
            background: `conic-gradient(from 0deg, ${hexToRgba(accent, 0.28)} 0deg, transparent 110deg)`,
          }}
        />
        {marks.map(({ sentence }) => {
          const angle = ((sentence + 0.5) / Math.max(total, 1)) * 2 * Math.PI - Math.PI / 2;
          const radius = 24 + (sentence % 3) * 9;
          return (
            <span
              key={sentence}
              className="absolute -ml-1.5 -mt-1.5 h-3 w-3 rounded-full"
              style={{
                left: `${50 + radius * Math.cos(angle)}%`,
                top: `${50 + radius * Math.sin(angle)}%`,
                background: accent,
                boxShadow: `0 0 10px ${accent}`,
              }}
            />
          );
        })}
      </div>
      <p className="mt-4 flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary">
        <ScanSearch className="h-4 w-4" strokeWidth={1.5} style={{ color: accent }} />
        {marks.length === 0
          ? "Todavía no marcas nada"
          : `${marks.length} de ${total} oraciones marcadas`}
      </p>
    </div>
  );
}
