"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Lightbulb, Loader2, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";

import {
  answerRun,
  checkAnswer,
  dropFromRun,
  firstLetters,
  makeBlanks,
  missingLabel,
  readRun,
  runIdeas,
  startRun,
  type Blank,
  type ClozeRun,
} from "@/lib/spark/cloze";
import { MIN_IDEAS, splitIdeas } from "@/lib/spark/recall";
import { hexToRgba } from "@/lib/utils/color";
import { errorMessage, sendJson } from "@/lib/utils/request";
import { dropDraft, useDraft } from "@/lib/utils/use-draft";

import { Button } from "@/components/ui/button";

import { getEngineTheme } from "@/modules/spark/engines/themes";
import type { SparkLearningSession, SparkTopic } from "@/modules/spark/types";

import { SessionShell } from "../SessionShell";
import { ChallengeCard } from "./shared/ChallengeCard";
import { NotesStep } from "./shared/NotesStep";
import { PhaseHUD } from "./shared/PhaseHUD";
import { StepHeading } from "./shared/StepHeading";

const theme = getEngineTheme("cloze");
const PHASES = ["Primera vuelta", "Lo que costó"] as const;

interface ClozeProps {
  session: SparkLearningSession;
  topic: SparkTopic;
  /** Sus apuntes con huecos; menos de tres si todavía no tiene. */
  blanks: Blank[];
}

/**
 * Completar: los apuntes con lo importante tapado. Lo que no sale vuelve al
 * final hasta que sale. Todo pasa en la pantalla: funciona aunque Nova no esté.
 */
export function ClozeExperience(props: ClozeProps) {
  const { topic, blanks } = props;
  if (blanks.length >= MIN_IDEAS) return <ClozeRounds {...props} />;
  return (
    <SessionShell
      engine="cloze"
      topics={[topic]}
      hudSlot={<PhaseHUD engine="cloze" phases={{ labels: PHASES, current: 0 }} />}
    >
      <div className="mx-auto w-full max-w-4xl px-4 pb-10 pt-6 md:px-8 md:pt-8">
        <NotesStep
          engine="cloze"
          topic={topic}
          label="Primero, tus apuntes"
          cta="Guardar y empezar"
          tooShort="Necesito un poco más: al menos tres frases completas para armar los huecos."
          isEnough={(notes) => makeBlanks(splitIdeas(notes), topic.title).length >= MIN_IDEAS}
        />
      </div>
    </SessionShell>
  );
}

function ClozeRounds({ session, topic, blanks }: ClozeProps) {
  const router = useRouter();
  const draftKey = `${session.id}:completar`;
  const [saved, save] = useDraft(draftKey, { keep: "device" });
  const run = useMemo(
    () => readRun(saved, blanks.length) ?? startRun(blanks.length),
    [saved, blanks.length],
  );
  const [busy, setBusy] = useState(false);

  const current = run.queue.at(0);
  const inPlay = new Set([...Object.keys(run.first).map(Number), ...run.queue]);
  const done = inPlay.size - run.queue.length;
  const phase = !run.queue.length ? PHASES.length : run.queue.some((i) => !(i in run.first)) ? 0 : 1;
  const keep = (next: ClozeRun) => save(JSON.stringify(next));

  const finish = async (final: ClozeRun) => {
    setBusy(true);
    try {
      await sendJson("POST", `/api/sessions/${session.id}/recall`, { ideas: runIdeas(final, blanks) });
      dropDraft(draftKey);
      router.replace(`/sessions/${session.id}/summary`);
    } catch (err) {
      setBusy(false);
      toast.error(errorMessage(err));
    }
  };

  const answer = (right: boolean) => {
    const next = answerRun(run, right);
    keep(next);
    if (!next.queue.length) void finish(next);
  };

  const drop = () => {
    keep(dropFromRun(run));
    toast("Esa frase ya no cuenta.", { action: { label: "Deshacer", onClick: () => keep(run) } });
  };

  return (
    <SessionShell
      engine="cloze"
      topics={[topic]}
      hudSlot={
        <PhaseHUD
          engine="cloze"
          phases={{ labels: PHASES, current: phase, badge: `${done} de ${inPlay.size} frases` }}
        />
      }
    >
      <div className="mx-auto w-full max-w-4xl px-4 pb-10 pt-6 md:px-8 md:pt-8">
        {current === undefined ? (
          <ChallengeCard engine="cloze" label="Completaste tus apuntes">
            <StepHeading title="Salieron todas">Falta ver cómo te fue.</StepHeading>
            <Button
              size="lg"
              disabled={busy}
              onClick={() => void finish(run)}
              className="mt-5 w-full text-white sm:w-auto"
              style={{ background: theme.coachGradient }}
            >
              {busy ? "Guardando…" : "Ver resultado"}
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Button>
          </ChallengeCard>
        ) : (
          <>
            <Dots run={run} />
            <Question
              blank={blanks[current]}
              again={current in run.first}
              last={run.queue.length === 1}
              busy={busy}
              onAnswer={answer}
              onDrop={inPlay.size > 1 ? drop : undefined}
            />
            {phase === 1 && (
              <div className="mt-3 flex justify-center">
                <Button variant="ghost" size="sm" disabled={busy} onClick={() => void finish(run)}>
                  Terminar aquí
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </SessionShell>
  );
}

/** Una marca por frase: la que toca, las que salieron y las que vuelven. */
function Dots({ run }: { run: ClozeRun }) {
  const [current] = run.queue;
  return (
    <div aria-hidden className="mb-4 flex flex-wrap items-center gap-1.5 px-1">
      {Array.from({ length: run.total }, (_, i) => {
        const pending = run.queue.includes(i);
        if (!pending && !(i in run.first)) return null;
        return (
          <span
            key={i}
            className="h-2 rounded-full transition-all duration-500 ease-spring"
            style={{
              width: i === current ? 28 : 8,
              background: !pending
                ? theme.accent
                : i === current
                  ? hexToRgba(theme.accent, 0.45)
                  : i in run.first
                    ? hexToRgba(theme.accent, 0.3)
                    : "rgba(0,0,0,0.1)",
            }}
          />
        );
      })}
    </div>
  );
}

type Verdict = "right" | "close" | "wrong" | "skipped";

const TONE: Record<"right" | "missed", { line: string; wash: string; ink: string }> = {
  right: { line: "#10B981", wash: "rgba(16,185,129,0.10)", ink: "#047857" },
  missed: { line: "#F59E0B", wash: "rgba(245,158,11,0.12)", ink: "#92400E" },
};

/** Tocar un botón no le quita el foco al campo: en el teléfono, el teclado se queda. */
const keepFocus = (event: MouseEvent) => event.preventDefault();

function Question({
  blank,
  again,
  last,
  busy,
  onAnswer,
  onDrop,
}: {
  blank: Blank;
  /** Ya se intentó y no salió. */
  again: boolean;
  /** Es la única que falta. */
  last: boolean;
  busy: boolean;
  onAnswer: (right: boolean) => void;
  onDrop?: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [hinted, setHinted] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) field.current?.focus();
  }, []);

  // El campo es siempre el mismo, para no cerrar el teclado entre frase y frase.
  const leave = (then: () => void) => {
    setTyped("");
    setHinted(false);
    setVerdict(null);
    then();
  };

  const { answer, pieces } = blank;
  const gap = pieces.findIndex((piece) => piece.hidden);
  const shown = verdict ? pieces[gap].text : typed;
  const tone = verdict && TONE[verdict === "right" ? "right" : "missed"];
  // Con una pista salió, pero falta que salga sin ella.
  const solved = verdict === "right" && !hinted;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (verdict) leave(() => onAnswer(solved));
    else if (typed.trim()) setVerdict(checkAnswer(typed, answer));
  };

  return (
    <ChallengeCard
      engine="cloze"
      label={again ? "Otra vez" : "Completa sin mirar"}
      aside={
        onDrop && (
          <button
            type="button"
            onClick={() => leave(onDrop)}
            aria-label="Quitar esta frase"
            title="Quitar: no es importante"
            className="-my-1.5 -mr-2 inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-tertiary transition-colors hover:bg-black/[0.05] hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )
      }
    >
      <form onSubmit={submit}>
        <p className="break-words text-[20px] font-medium leading-[1.9] tracking-tight text-ink md:text-[25px]">
          <Pieces pieces={pieces.slice(0, gap)} revealed={Boolean(verdict)} />
          <input
            ref={field}
            value={shown}
            maxLength={80}
            aria-label={missingLabel(answer)}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint={verdict ? "next" : "done"}
            onChange={(e) => {
              if (!verdict) setTyped(e.target.value);
            }}
            className="h-[1.7em] max-w-full rounded-xl border-2 px-2 text-center font-semibold outline-none transition-colors"
            style={{
              width: `${Math.max(7, shown.length + 2)}ch`,
              borderColor: tone?.line ?? hexToRgba(theme.accent, 0.5),
              background: tone?.wash ?? hexToRgba(theme.accent, 0.06),
              color: tone?.ink ?? theme.ink,
            }}
          />
          <Pieces pieces={pieces.slice(gap + 1)} revealed={Boolean(verdict)} />
        </p>

        <div className="mt-4 min-h-[3rem] text-[15px] leading-relaxed" aria-live="polite">
          {verdict ? (
            <Feedback verdict={verdict} typed={typed.trim()} hinted={hinted} again={again} last={last} />
          ) : (
            <p className="text-ink-secondary">
              {missingLabel(answer)}
              {hinted && (
                <>
                  {" "}
                  · empieza con <strong className="font-semibold text-ink">{firstLetters(answer)}</strong>
                </>
              )}
            </p>
          )}
        </div>

        <div className="mt-4 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          {!verdict ? (
            <Button
              type="button"
              variant="ghost"
              onMouseDown={keepFocus}
              onClick={() => (hinted ? setVerdict("skipped") : setHinted(true))}
            >
              {!hinted && <Lightbulb className="h-4 w-4" strokeWidth={1.5} />}
              {hinted ? "No la sé" : "Dame una pista"}
            </Button>
          ) : verdict === "close" || verdict === "wrong" ? (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onMouseDown={keepFocus}
              onClick={() => leave(() => onAnswer(true))}
            >
              <Check className="h-4 w-4" strokeWidth={1.5} />
              La mía también vale
            </Button>
          ) : (
            <span />
          )}
          <Button
            type="submit"
            size="lg"
            disabled={busy || (!verdict && !typed.trim())}
            onMouseDown={keepFocus}
            className="text-white"
            style={{ background: theme.coachGradient }}
          >
            {busy ? "Guardando…" : !verdict ? "Comprobar" : solved && last ? "Ver resultado" : "Siguiente"}
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            )}
          </Button>
        </div>
      </form>
    </ChallengeCard>
  );
}

/** El resto de la frase. Lo tapado se repite: aparece al comprobar. */
function Pieces({ pieces, revealed }: { pieces: Blank["pieces"]; revealed: boolean }) {
  return (
    <span>
      {pieces.map(({ text, hidden }, i) =>
        !hidden ? (
          text
        ) : revealed ? (
          <strong key={i} className="font-semibold" style={{ color: theme.ink }}>
            {text}
          </strong>
        ) : (
          <span
            key={i}
            aria-label="hueco"
            className="mx-0.5 inline-block w-[4ch] border-b-2 align-baseline"
            style={{ borderColor: hexToRgba(theme.accent, 0.5) }}
          >
            &nbsp;
          </span>
        ),
      )}
    </span>
  );
}

function Feedback({
  verdict,
  typed,
  hinted,
  again,
  last,
}: {
  verdict: Verdict;
  typed: string;
  hinted: boolean;
  again: boolean;
  last: boolean;
}) {
  const back = last ? "Inténtala otra vez." : "Vuelve al final para que la intentes de nuevo.";
  if (verdict === "right") {
    return (
      <p className="flex items-start gap-2 font-medium text-emerald-800">
        <Check className="mt-1 h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
        <span>{hinted ? `Bien, con ayuda. ${back}` : again ? "Ahora sí." : "Bien, a la primera."}</span>
      </p>
    );
  }
  return (
    <p className="flex items-start gap-2 text-amber-950">
      <RotateCcw className="mt-1 h-4 w-4 shrink-0 text-amber-700" strokeWidth={1.5} aria-hidden />
      <span>
        {verdict === "close" && <strong className="font-semibold">Casi. </strong>}
        {verdict !== "skipped" && <>Escribiste «{typed}». </>}
        {back}
      </span>
    </p>
  );
}
