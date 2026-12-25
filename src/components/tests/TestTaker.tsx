"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronLeft, Loader2, Timer, X } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils/cn";
import { hexToRgba } from "@/lib/utils/color";
import { errorMessage, postJson } from "@/lib/utils/request";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

import { getEngineTheme } from "@/modules/spark/engines/themes";
import type { TestQuestion, TestType } from "@/modules/spark/types";

import { QuestionInput } from "./QuestionInput";
import { isAnswered, TEST_TYPES } from "./test-types";
import { useTestDraft } from "./useTestDraft";

/** Una prueba en curso. El reloj es opcional y nunca envía por su cuenta. */
export function TestTaker({
  sessionId,
  testType,
  questions,
  topicTitles,
}: {
  sessionId: string;
  testType: TestType;
  questions: TestQuestion[];
  topicTitles: string[];
}) {
  const router = useRouter();
  const theme = getEngineTheme(testType === "desarrollo" ? "test_desarrollo" : "test_alternativas");
  const info = TEST_TYPES[testType];
  const { answers, endsAt, answer, setEndsAt, clear } = useTestDraft(sessionId);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const secondsLeft = useSecondsLeft(endsAt);

  const total = questions.length;
  const question = questions[index];
  const missing = questions.filter((q) => !isAnswered(answers[q.id])).length;
  const isLast = index === total - 1;

  const submit = async () => {
    setConfirming(false);
    setEndsAt(null);
    setBusy(true);
    try {
      await postJson("/api/tests/submit", {
        session_id: sessionId,
        answers: questions.map((q) => answers[q.id] ?? { question_id: q.id }),
      });
      clear();
      router.replace(`/tests/${sessionId}/results`);
    } catch (err) {
      setBusy(false);
      toast.error(errorMessage(err));
    }
  };
  const requestSubmit = () => (missing > 0 ? setConfirming(true) : void submit());

  return (
    <div
      className="relative flex min-h-dvh flex-col"
      style={{ "--engine-accent": theme.accent } as CSSProperties}
    >
      <header className="sticky top-0 z-30 border-b border-black/[0.05] bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center gap-3 px-4 md:px-8">
          <Link
            href="/dashboard"
            aria-label="Salir. Tus respuestas quedan guardadas en este dispositivo."
            className="hit-area -ml-1 inline-flex items-center gap-1 rounded-full py-2 pr-2 text-[13px] font-medium text-ink-secondary transition-colors hover:text-ink"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
            <span className="hidden sm:inline">Salir</span>
          </Link>
          <span
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-soft"
            style={{ background: theme.coachGradient }}
          >
            <info.Icon className="h-4 w-4" strokeWidth={1.5} />
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <h1 className="truncate text-[14px] font-semibold text-ink">{info.title}</h1>
            <p className="truncate text-[12px] text-ink-secondary">{topicTitles.join(" · ")}</p>
          </div>
          {secondsLeft === null ? (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => setEndsAt(Date.now() + total * info.secondsPerQuestion * 1000)}
            >
              <Timer className="h-4 w-4" strokeWidth={1.5} />
              <span className="hidden sm:inline">Poner reloj</span>
              <span className="sr-only sm:hidden">Poner reloj</span>
            </Button>
          ) : (
            <button
              type="button"
              onClick={() => setEndsAt(null)}
              aria-label="Quitar el reloj"
              title="Quitar el reloj"
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full border bg-white px-3 text-[14px] font-semibold",
                secondsLeft < 60 ? "border-rose-300 text-rose-700" : "border-black/[0.10] text-ink",
              )}
            >
              <Timer className="h-4 w-4" strokeWidth={1.5} />
              {clock(secondsLeft)}
              <X className="h-3.5 w-3.5 text-ink-tertiary" strokeWidth={1.5} />
            </button>
          )}
        </div>
        <div className="h-1" style={{ background: hexToRgba(theme.accent, 0.14) }}>
          <div
            className="h-full rounded-r-full transition-[width] duration-500"
            style={{ width: `${((total - missing) / total) * 100}%`, background: theme.coachGradient }}
          />
        </div>
      </header>

      {busy ? (
        <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
          <Loader2 className="h-9 w-9 animate-spin" strokeWidth={1.5} style={{ color: theme.accent }} />
          <p className="text-[18px] font-semibold tracking-tight text-ink">
            {testType === "desarrollo" ? "Nova está leyendo tus respuestas…" : "Corrigiendo tu prueba…"}
          </p>
        </main>
      ) : (
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-24 pt-6 md:px-8 md:pt-10">
          <article
            key={question.id}
            className="engine-card-rise rounded-3xl border bg-white/90 p-5 shadow-soft md:p-9"
            style={{ borderColor: hexToRgba(theme.accent, 0.2) }}
          >
            <p className="text-[14px] font-semibold" style={{ color: theme.ink }}>
              Pregunta {index + 1} de {total}
            </p>
            <h2 className="mb-6 mt-2 text-[20px] font-semibold leading-snug tracking-tight text-ink md:text-[24px]">
              {question.text}
            </h2>
            <QuestionInput
              question={question}
              testType={testType}
              answer={answers[question.id]}
              onAnswer={answer}
            />
          </article>

          <div className="mt-6 flex items-center justify-between gap-3">
            <Button variant="ghost" onClick={() => setIndex(index - 1)} disabled={index === 0}>
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
              Anterior
            </Button>
            {isLast ? (
              <Button variant="spark" onClick={requestSubmit}>
                Enviar prueba
              </Button>
            ) : (
              <Button onClick={() => setIndex(index + 1)}>
                Siguiente
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            )}
          </div>

          <nav aria-label="Ir a una pregunta" className="mt-8 flex flex-wrap justify-center gap-2">
            {questions.map((q, i) => {
              const done = isAnswered(answers[q.id]);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Pregunta ${i + 1}, ${done ? "respondida" : "sin responder"}`}
                  aria-current={i === index ? "step" : undefined}
                  className={cn(
                    "h-9 w-9 rounded-full border text-[13px] font-semibold transition-colors",
                    i === index
                      ? "border-transparent bg-foreground text-background"
                      : done
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                        : "border-black/[0.10] bg-white text-ink-secondary hover:border-black/[0.25]",
                  )}
                >
                  {i + 1}
                </button>
              );
            })}
          </nav>
          {missing === 0 && !isLast && (
            <div className="mt-8 flex flex-col items-center gap-3 text-center">
              <p className="text-[14px] text-ink-secondary">Ya respondiste todas.</p>
              <Button variant="spark" size="lg" onClick={() => void submit()}>
                Enviar prueba
              </Button>
            </div>
          )}
        </main>
      )}

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={missing === 1 ? "Te falta una pregunta" : `Te faltan ${missing} preguntas`}
        description="Las que dejes en blanco cuentan como incorrectas."
        confirmLabel="Enviar así"
        onConfirm={() => void submit()}
      />
      <ConfirmDialog
        open={secondsLeft === 0}
        onOpenChange={(open) => !open && setEndsAt(null)}
        title="Se acabó el tiempo"
        description="Puedes enviar lo que tienes, o cancelar y seguir sin reloj."
        confirmLabel="Enviar prueba"
        onConfirm={() => void submit()}
      />
    </div>
  );
}

/** Segundos que faltan para `endsAt`; null si no hay reloj. */
function useSecondsLeft(endsAt: number | null): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (endsAt === null) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [endsAt]);
  return endsAt === null ? null : Math.max(0, Math.ceil((endsAt - now) / 1000));
}

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
