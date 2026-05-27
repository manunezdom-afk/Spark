"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Baby,
  Smile,
  Check,
  ArrowRight,
  AlertCircle,
  BookOpenCheck,
  Activity,
  Award,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SessionShell } from "../SessionShell";
import { PhaseHUD } from "./shared/PhaseHUD";
import { NovaThinking } from "./shared/NovaCoach";
import { CompletionPanel } from "./shared/CompletionPanel";
import { SessionLoadingShell } from "./shared/SessionLoadingShell";
import { useSessionEngine } from "../useSessionEngine";
import { getEngineTheme } from "@/modules/spark/engines/themes";
import type {
  FeynmanPayload,
  SparkLearningSession,
  SparkSessionTurn,
  SparkTopic,
} from "@/modules/spark/types";

const ROUND_LABELS = ["Apertura", "Explicación I", "Explicación II", "Síntesis"] as const;

interface RoundEntry {
  round: number;
  childQuestion: string;
  payload: FeynmanPayload | null;
  userExplanation?: string;
  simplicityScore?: number | null;
  jargonDetected?: string[];
  closed: boolean;
}

// Spanish Jargon Scanner definitions
const JARGON_SUFFIXES = [
  "ismo",
  "ista",
  "logia",
  "logía",
  "tico",
  "tica",
  "ticos",
  "ticas",
  "miento",
  "mientos",
  "cion",
  "ción",
  "ciones",
  "alidad",
  "bilidad",
  "tud",
  "tudes",
];

const EXCLUDED_LONG_WORDS = new Set([
  "entonces",
  "importante",
  "diferente",
  "diferentes",
  "explicacion",
  "explicación",
  "ejemplo",
  "ejemplos",
  "entender",
  "comprension",
  "comprensión",
  "sencillo",
  "sencilla",
  "sencillos",
  "sencillas",
  "pequeño",
  "pequeña",
  "situacion",
  "situación",
  "conceptos",
  "palabras",
  "nosotros",
  "ustedes",
  "mientras",
  "cualquier",
  "cualquiera",
  "alrededor",
  "desarrollo",
  "preguntas",
  "actividad",
  "actividades",
  "problema",
  "problemas",
  "solución",
  "soluciónes",
  "respuesta",
  "respuestas",
  "correcto",
  "incorrecto",
]);

function scanJargon(text: string): string[] {
  const trimmed = text.trim().toLowerCase();
  if (!trimmed) return [];

  // Clean punctuation
  const cleanText = trimmed.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?¿!]/g, "");
  const words = cleanText.split(/\s+/).filter(Boolean);

  const jargonFound = new Set<string>();

  for (const w of words) {
    if (w.length <= 6) continue;
    if (EXCLUDED_LONG_WORDS.has(w)) continue;

    // Check suffixes
    const matchesSuffix = JARGON_SUFFIXES.some((suffix) => w.endsWith(suffix));

    // Or if word is extremely long (like > 10 characters), it's highly academic in Spanish
    if (matchesSuffix || w.length > 10) {
      jargonFound.add(w);
    }
  }

  return Array.from(jargonFound);
}

export function FeynmanExperience({
  session,
  topics,
  initialTurns,
}: {
  session: SparkLearningSession;
  topics: SparkTopic[];
  initialTurns: SparkSessionTurn[];
}) {
  const engine = useSessionEngine({ session, initialTurns });
  const theme = getEngineTheme(session.engine);
  const [draft, setDraft] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const roundEntries = useMemo(
    () => buildRoundEntries(engine.turns),
    [engine.turns],
  );

  const liveJargon = useMemo(() => scanJargon(draft), [draft]);
  const liveSimplicity = useMemo(
    () => Math.max(0, 100 - liveJargon.length * 15),
    [liveJargon],
  );

  const currentEntry = roundEntries.find((r) => !r.closed && r.childQuestion);
  const closedEntries = roundEntries.filter((r) => r.closed);
  const lastAssistant = engine.turns[engine.turns.length - 1];
  const lastPayload =
    lastAssistant?.role === "assistant" && lastAssistant.payload?.type === "feynman"
      ? (lastAssistant.payload as FeynmanPayload)
      : null;

  // Reset textarea when round changes
  useEffect(() => {
    setDraft("");
    if (textareaRef.current) textareaRef.current.focus();
  }, [currentEntry?.childQuestion]);

  const isInitialLoading =
    engine.assistantTurnsCount === 0 &&
    session.status === "active" &&
    !engine.completionScore;

  if (isInitialLoading) {
    return <SessionLoadingShell session={session} topics={topics} />;
  }

  async function submitExplanation() {
    if (!draft.trim() || engine.status !== "idle") return;
    const text = draft;
    setDraft("");
    await engine.send(text);
  }

  const currentRoundNum = currentEntry?.payload?.round ?? Math.min(4, roundEntries.length);
  const phaseIdx = Math.max(0, Math.min(3, currentRoundNum - 1));
  const meterValue = engine.isCompleted ? 1 : closedEntries.length / 4;

  const simplicityGrades = closedEntries
    .map((e) => e.simplicityScore)
    .filter((s): s is number => typeof s === "number");

  const avgSimplicity =
    simplicityGrades.length > 0
      ? simplicityGrades.reduce((a, b) => a + b, 0) / simplicityGrades.length
      : null;

  // Render variables for Child Mood
  const { childMood, moodColor } = getChildMood(liveJargon.length, lastPayload?.child_reaction);

  return (
    <SessionShell
      engine={session.engine}
      topics={topics}
      status={engine.isCompleted ? "completed" : "active"}
      onComplete={engine.complete}
      canComplete={engine.userTurnsCount > 0}
      errorMessage={engine.errorMessage}
      canRetry={engine.canRetry}
      onRetry={engine.retry}
      hudSlot={
        <PhaseHUD
          engine={session.engine}
          kicker="Método Feynman"
          phaseLabels={[...ROUND_LABELS]}
          currentPhase={phaseIdx}
          meterLabel={avgSimplicity !== null ? "Simplicidad" : "Rondas listas"}
          meterValue={meterValue}
          badge={
            avgSimplicity !== null
              ? `ø ${Math.round(avgSimplicity)}% simplicidad`
              : `${closedEntries.length} / 4 rondas`
          }
        />
      }
    >
      <div className="grid lg:grid-cols-[1fr_320px] gap-6 px-5 md:px-8 py-8 max-w-6xl mx-auto w-full">
        <div className="flex flex-col gap-6 min-w-0">
          {engine.completionScore ? (
            <CompletionPanel
              score={engine.completionScore}
              sessionId={session.id}
              topicId={session.topic_ids[0]}
            />
          ) : currentEntry && currentEntry.childQuestion ? (
            <article
              key={currentEntry.childQuestion}
              className="rounded-3xl border bg-white/85 p-6 md:p-8 engine-card-rise shadow-soft overflow-hidden"
              style={{
                borderColor: hexToRgba(theme.accent, 0.22),
                boxShadow: `0 12px 36px ${hexToRgba(theme.accent, 0.10)}`,
              }}
            >
              <div className="grid md:grid-cols-[260px_1fr] gap-8 items-start">
                {/* Left Column: Interactive Child & Classroom Panel */}
                <div className="flex flex-col items-center gap-5">
                  <ChildClassroom
                    simplicity={draft.trim() ? liveSimplicity : 100}
                    jargonCount={liveJargon.length}
                    mood={childMood}
                    moodColor={moodColor}
                    accent={theme.accent}
                  />

                  {/* Prior Turn Grade (Child's Rating of Prior Explanation) */}
                  {lastPayload && lastPayload.simplicity_score !== null && (
                    <div
                      className="w-full p-4 rounded-2xl border flex flex-col gap-2 bg-emerald-500/[0.02]"
                      style={{ borderColor: hexToRgba(theme.accent, 0.15) }}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-emerald-800 flex items-center gap-1.5">
                          <Award className="w-3.5 h-3.5" strokeWidth={1.5} />
                          Último veredicto
                        </span>
                        <span className="font-mono font-bold text-emerald-600 bg-emerald-100/50 px-2 py-0.5 rounded-md">
                          {lastPayload.simplicity_score}%
                        </span>
                      </div>
                      {lastPayload.child_reaction && (
                        <p className="text-[11px] leading-relaxed text-muted-foreground italic">
                          &ldquo;{lastPayload.child_reaction}&rdquo;
                        </p>
                      )}
                      {lastPayload.jargon_detected.length > 0 && (
                        <div className="flex flex-col gap-1 mt-1">
                          <span className="text-[10px] uppercase font-bold tracking-wider text-rose-500">
                            Jerga detectada por Nova:
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {lastPayload.jargon_detected.map((word) => (
                              <span
                                key={word}
                                className="px-1.5 py-0.2 rounded bg-rose-50 border border-rose-100 text-rose-600 text-[9px] font-mono"
                              >
                                {word}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Right Column: Lined Slate & Conversation Pane */}
                <div className="flex flex-col gap-5">
                  {/* Dialogue Bubble */}
                  <div className="relative p-5 rounded-2xl bg-slate-50 border border-slate-100 shadow-sm flex flex-col gap-1.5">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-600 flex items-center gap-1">
                      <Baby className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Nova (Niño curioso)
                    </span>
                    <p className="text-sm font-medium text-slate-800 leading-relaxed">
                      {currentEntry.childQuestion}
                    </p>
                    <div className="absolute top-6 -left-2 w-4 h-4 bg-slate-50 border-l border-t border-slate-100 rotate-[-45deg] hidden md:block" />
                  </div>

                  {/* Simplification Draft pad */}
                  <div className="flex flex-col gap-2">
                    <div className="flex justify-between items-center px-1">
                      <span className="text-xs font-bold tracking-wide uppercase text-muted-foreground flex items-center gap-1.5">
                        <BookOpenCheck className="w-4 h-4" strokeWidth={1.5} />
                        Tu explicación simple
                      </span>
                      {draft.trim() && (
                        <span
                          className={`text-xs font-mono font-bold ${
                            liveSimplicity >= 80
                              ? "text-emerald-600"
                              : liveSimplicity >= 50
                              ? "text-amber-600"
                              : "text-rose-500 animate-pulse"
                          }`}
                        >
                          Claridad: {liveSimplicity}%
                        </span>
                      )}
                    </div>

                    <div className="relative rounded-2xl border bg-white shadow-inner overflow-hidden border-slate-200">
                      {/* Notebook lines effect */}
                      <div
                        className="absolute inset-0 pointer-events-none select-none opacity-40"
                        style={{
                          backgroundImage: `linear-gradient(rgba(226, 232, 240, 0.6) 1px, transparent 1px)`,
                          backgroundSize: `100% 28px`,
                          marginTop: "8px",
                        }}
                      />

                      <Textarea
                        ref={textareaRef}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        placeholder="Escribe aquí tu explicación. Usa analogías de juguetes, comida o superhéroes y evita tecnicismos."
                        className="w-full min-h-[160px] max-h-[300px] border-0 bg-transparent py-3 px-4 resize-y text-sm leading-[28px] focus-visible:ring-0 focus-visible:ring-offset-0 text-slate-800 placeholder:text-muted-foreground/60 relative z-10"
                        disabled={engine.status !== "idle"}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                            e.preventDefault();
                            void submitExplanation();
                          }
                        }}
                      />
                    </div>

                    {/* Jargon badges tracker */}
                    {draft.trim() && liveJargon.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-2 items-center px-1">
                        <span className="text-[11px] font-medium text-rose-600 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                          Jerga detectada:
                        </span>
                        {liveJargon.map((word) => (
                          <span
                            key={word}
                            className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-rose-50 text-rose-600 border border-rose-200/50 shadow-[0_0_8px_rgba(239,68,68,0.06)]"
                          >
                            {word}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Hint text */}
                    <p className="text-[11px] text-muted-foreground px-1 mt-1 leading-relaxed">
                      Consejo: Explícalo como si tuvieras 10 años. Presiona{" "}
                      <kbd className="px-1.5 py-0.5 rounded bg-muted border font-mono text-[9px] font-bold">
                        ⌘ + Enter
                      </kbd>{" "}
                      para enviar tu explicación.
                    </p>
                  </div>

                  {/* Actions row */}
                  <div className="flex items-center justify-end gap-3 mt-2">
                    <Button
                      onClick={submitExplanation}
                      disabled={!draft.trim() || engine.status !== "idle"}
                      className="rounded-xl px-5 text-white font-medium flex items-center gap-2"
                      style={{ background: theme.accent }}
                    >
                      <span>Explicar</span>
                      <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                    </Button>
                  </div>
                </div>
              </div>
            </article>
          ) : engine.status === "streaming" ? (
            <div
              className="rounded-3xl border bg-white/70 p-8 shadow-soft"
              style={{ borderColor: hexToRgba(theme.accent, 0.18) }}
            >
              <NovaThinking engine={session.engine} text={engine.streamingText} fullText />
            </div>
          ) : (
            <div className="rounded-3xl border border-black/[0.06] bg-white/60 p-8 text-center text-sm text-muted-foreground shadow-soft">
              El niño se prepara para escucharte…
            </div>
          )}
        </div>

        {/* Sidebar: Rounds Timeline Log */}
        <RoundsLog entries={roundEntries} currentRound={currentRoundNum} accent={theme.accent} />
      </div>
    </SessionShell>
  );
}

// ─────────────────────────────────────────────────────────────
// Interactive Semicircular Active Listening Child Avatar
// ─────────────────────────────────────────────────────────────

function ChildClassroom({
  simplicity,
  jargonCount,
  mood,
  moodColor,
  accent,
}: {
  simplicity: number;
  jargonCount: number;
  mood: string;
  moodColor: { bg: string; border: string; text: string; shadow: string };
  accent: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center p-5 bg-white/40 backdrop-blur-md rounded-2xl border border-white/50 shadow-inner w-full max-w-[280px] mx-auto gap-4">
      {/* Semicircular glass dome containing Baby/Smile Icon and Concentric rings */}
      <div className="relative w-40 h-40 flex items-center justify-center select-none overflow-hidden rounded-full bg-slate-50 border border-slate-200/50 shadow-md">
        
        {/* Semicircular radial spotlight glow behind child */}
        <div
          className="absolute bottom-0 inset-x-2 h-20 rounded-t-full transition-all duration-1000 blur-xl opacity-60"
          style={{
            background: `radial-gradient(circle, ${hexToRgba(accent, 0.4)} 0%, transparent 70%)`,
          }}
        />

        {/* Concentric rotating active listening rings */}
        <div className="absolute inset-2 border border-slate-200/20 rounded-full" />
        <div
          className={`absolute inset-4 rounded-full border-2 border-dashed transition-all duration-1000 ${
            jargonCount > 0
              ? "border-rose-400 animate-[spin_24s_linear_infinite]"
              : "border-emerald-400/80 animate-[spin_20s_linear_infinite]"
          }`}
        />
        <div
          className={`absolute inset-7 rounded-full border border-dashed transition-all duration-1000 ${
            jargonCount > 0
              ? "border-rose-300 animate-[spin_12s_linear_infinite_reverse]"
              : "border-emerald-300/60 animate-[spin_14s_linear_infinite_reverse]"
          }`}
        />

        {/* Child Avatar Icon inside inner bubble */}
        <div className="absolute inset-10 rounded-full bg-white/75 backdrop-blur-md border border-slate-100 flex items-center justify-center shadow-inner relative z-10">
          {jargonCount > 0 ? (
            <Baby className="w-10 h-10 text-rose-500 animate-bounce" strokeWidth={1.5} />
          ) : simplicity >= 80 ? (
            <Smile className="w-10 h-10 text-emerald-500 animate-pulse" strokeWidth={1.5} />
          ) : (
            <Baby className="w-10 h-10 text-slate-500" strokeWidth={1.5} />
          )}
        </div>
      </div>

      {/* Real-time interactive Child Mood badge */}
      <div className="flex flex-col items-center gap-1.5 w-full">
        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
          Humor del niño
        </span>
        <div
          className="px-3 py-1 rounded-full border text-[11px] font-semibold text-center leading-none transition-all duration-500"
          style={{
            background: moodColor.bg,
            borderColor: moodColor.border,
            color: moodColor.text,
            boxShadow: `0 2px 8px ${moodColor.shadow}`,
          }}
        >
          {mood}
        </div>
      </div>

      {/* Real-time interactive simplicity progress bar */}
      <div className="w-full flex flex-col gap-1 px-1">
        <div className="flex justify-between items-center text-[10px] font-medium text-slate-500">
          <span>Claridad de jerga</span>
          <span>{simplicity}%</span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-slate-100 border border-slate-200/50 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${simplicity}%`,
              background: jargonCount > 0 ? "#F43F5E" : "#10B981",
              boxShadow: jargonCount > 0
                ? "0 0 8px rgba(244, 63, 94, 0.4)"
                : "0 0 8px rgba(16, 185, 129, 0.4)",
            }}
          />
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Sidebar: Rounds Timeline Log
// ─────────────────────────────────────────────────────────────

function RoundsLog({
  entries,
  currentRound,
  accent,
}: {
  entries: RoundEntry[];
  currentRound: number;
  accent: string;
}) {
  return (
    <div
      className="rounded-3xl border bg-white/45 backdrop-blur-xl p-5 border-white/40 shadow-soft flex flex-col gap-4 self-start w-full lg:max-w-[320px]"
      style={{
        boxShadow: `inset 0 0 12px ${hexToRgba(accent, 0.02)}, 0 8px 32px rgba(0,0,0,0.03)`,
      }}
    >
      <div className="flex items-center gap-2 border-b border-black/[0.05] pb-3 px-1">
        <Activity className="w-4 h-4 text-muted-foreground" strokeWidth={1.5} />
        <span className="font-bold text-xs uppercase tracking-wider text-slate-700">
          Registro de Rondas
        </span>
      </div>

      <div className="flex flex-col gap-4 relative pl-3 border-l border-slate-200/80">
        {entries.map((e) => {
          const isCompleted = e.closed;
          const isActive = currentRound === e.round && !isCompleted;
          
          return (
            <div key={e.round} className="relative flex flex-col gap-1">
              {/* Vertical timeline node indicator */}
              <div
                className={`absolute -left-[19px] top-1.5 w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
                  isCompleted
                    ? "bg-emerald-500 border-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.3)] text-white"
                    : isActive
                    ? "bg-white border-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.3)]"
                    : "bg-white border-slate-200"
                }`}
              >
                {isCompleted && <Check className="w-2 h-2 text-white" strokeWidth={1.5} />}
              </div>

              {/* Header */}
              <div className="flex justify-between items-center">
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    isActive
                      ? "text-emerald-700"
                      : isCompleted
                      ? "text-slate-800"
                      : "text-muted-foreground/60"
                  }`}
                >
                  Ronda {e.round}
                </span>

                {isCompleted && e.simplicityScore !== null && e.simplicityScore !== undefined && (
                  <span className="text-[10px] font-mono font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-100">
                    {e.simplicityScore}%
                  </span>
                )}
              </div>

              {/* Subtitle / Details */}
              <p
                className={`text-xs ${
                  isCompleted
                    ? "text-slate-600 font-medium"
                    : isActive
                    ? "text-slate-800 font-medium"
                    : "text-muted-foreground/50"
                }`}
              >
                {ROUND_LABELS[e.round - 1]}
              </p>

              {/* Prior jargon warnings in round log */}
              {isCompleted && e.jargonDetected && e.jargonDetected.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {e.jargonDetected.map((j) => (
                    <span
                      key={j}
                      className="px-1 py-0.2 text-[8px] font-mono bg-rose-50 text-rose-600 rounded border border-rose-100"
                    >
                      {j}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Logic Helpers
// ─────────────────────────────────────────────────────────────

function buildRoundEntries(turns: SparkSessionTurn[]): RoundEntry[] {
  const out: RoundEntry[] = [];
  let pendingQ: { text: string; payload: FeynmanPayload | null } | null = null;

  for (const t of turns) {
    if (t.role === "assistant") {
      const payload =
        t.payload?.type === "feynman" ? (t.payload as FeynmanPayload) : null;

      // Graded by the next assistant payload
      if (out.length > 0 && out[out.length - 1].userExplanation) {
        if (payload && payload.simplicity_score !== null && payload.simplicity_score !== undefined) {
          out[out.length - 1].simplicityScore = payload.simplicity_score;
          out[out.length - 1].jargonDetected = payload.jargon_detected;
        }
        out[out.length - 1].closed = true;
      }

      if (pendingQ !== null) {
        out.push({
          round: pendingQ.payload?.round ?? -1,
          childQuestion: pendingQ.text,
          payload: pendingQ.payload,
          closed: false,
        });
      }

      const childQuestionText = payload?.child_question
        ? payload.child_question
        : stripJson(t.content);

      pendingQ = { text: childQuestionText, payload };
    } else if (t.role === "user") {
      if (pendingQ !== null) {
        out.push({
          round: pendingQ.payload?.round ?? -1,
          childQuestion: pendingQ.text,
          payload: pendingQ.payload,
          userExplanation: t.content,
          closed: false,
        });
        pendingQ = null;
      } else if (out.length > 0) {
        out[out.length - 1].userExplanation = t.content;
      }
    }
  }

  if (pendingQ !== null) {
    out.push({
      round: pendingQ.payload?.round ?? -1,
      childQuestion: pendingQ.text,
      payload: pendingQ.payload,
      closed: false,
    });
  }

  // Ensure entries rounds 1 to 4 are represented for UI preview
  const finalEntries: RoundEntry[] = [];
  for (let r = 1; r <= 4; r++) {
    const existing = out.find((entry) => entry.round === r);
    if (existing) {
      finalEntries.push(existing);
    } else {
      finalEntries.push({
        round: r,
        childQuestion: "",
        payload: null,
        closed: false,
      });
    }
  }

  return finalEntries;
}

function stripJson(text: string): string {
  return text.replace(/```json[\s\S]*?```/g, "").trim();
}

function hexToRgba(hex: string, alpha: number) {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getChildMood(
  liveJargonCount: number,
  reaction: string | null | undefined
) {
  if (liveJargonCount > 0) {
    return {
      childMood: "¡Confundido por tecnicismos! 🤯",
      moodColor: {
        bg: "rgba(239, 68, 68, 0.05)",
        border: "rgba(239, 68, 68, 0.22)",
        text: "rgb(220, 38, 38)",
        shadow: "rgba(239, 68, 68, 0.05)",
      },
    };
  }

  if (reaction && (reaction.toLowerCase().includes("gracias") || reaction.toLowerCase().includes("genial") || reaction.toLowerCase().includes("entiendo"))) {
    return {
      childMood: "¡Entendiendo súper claro! 🌟",
      moodColor: {
        bg: "rgba(16, 185, 129, 0.05)",
        border: "rgba(16, 185, 129, 0.22)",
        text: "rgb(5, 150, 105)",
        shadow: "rgba(16, 185, 129, 0.05)",
      },
    };
  }

  return {
    childMood: "Escuchando con atención... 👶",
    moodColor: {
      bg: "rgba(59, 130, 246, 0.05)",
      border: "rgba(59, 130, 246, 0.22)",
      text: "rgb(37, 99, 235)",
      shadow: "rgba(59, 130, 246, 0.05)",
    },
  };
}
