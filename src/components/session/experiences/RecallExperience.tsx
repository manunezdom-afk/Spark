"use client";

import { useDeferredValue, useMemo, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, ChevronDown, Lightbulb, Loader2, PencilLine, X } from "lucide-react";
import { toast } from "sonner";

import {
  compareIdeas,
  MIN_IDEAS,
  recallHint,
  splitIdeas,
  type Idea,
} from "@/lib/spark/recall";
import { cn } from "@/lib/utils/cn";
import { hexToRgba } from "@/lib/utils/color";
import { errorMessage, sendJson } from "@/lib/utils/request";
import { ofTopic } from "@/lib/utils/text";
import { useDraft } from "@/lib/utils/use-draft";
import { useGrowingField } from "@/lib/utils/use-growing-field";

import { NotesFileButton } from "@/components/notes/NotesFileButton";
import { NotesFileCard } from "@/components/notes/NotesFileCard";
import { useNotesFile } from "@/components/notes/useNotesFile";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { MAX_ANSWER_CHARS } from "@/modules/spark/conversation";
import { getEngineTheme } from "@/modules/spark/engines/themes";
import { MAX_NOTES } from "@/modules/spark/material";
import type { SparkLearningSession, SparkTopic } from "@/modules/spark/types";

import { SessionShell } from "../SessionShell";
import { ChallengeCard } from "./shared/ChallengeCard";
import { PhaseHUD } from "./shared/PhaseHUD";

const theme = getEngineTheme("recall");
const PHASES = ["Recuerda", "Compara"] as const;
const NOTHING = "Esta vez no recordé nada.";
const TITLE = "text-balance text-[24px] font-semibold leading-[1.15] tracking-tight text-ink md:text-[32px]";
const LEAD = "mt-2 max-w-xl text-[15px] leading-relaxed text-ink-secondary md:text-[16px]";

/**
 * De memoria: escribir lo que se recuerda sin mirar y compararlo con los
 * apuntes. Todo pasa en la pantalla: funciona aunque Nova no esté.
 */
export function RecallExperience({
  session,
  topic,
  ideas,
  written,
}: {
  session: SparkLearningSession;
  topic: SparkTopic;
  /** Las ideas de sus apuntes; menos de tres si todavía no tiene. */
  ideas: string[];
  /** Lo que ya había escrito, si vuelve a la sesión. */
  written: string | null;
}) {
  const [text, setText] = useDraft(
    `${session.id}:recuerdo`,
    written && written !== NOTHING ? written : "",
  );
  const [comparing, setComparing] = useState(written !== null);
  const enough = ideas.length >= MIN_IDEAS;

  const compared = useDeferredValue(text);
  const found = useMemo(
    () => (enough ? compareIdeas(compared, ideas, topic.title) : []),
    [compared, ideas, enough, topic.title],
  );
  const count = found.filter((idea) => idea.remembered).length;

  return (
    <SessionShell
      engine="recall"
      topics={[topic]}
      hudSlot={
        <PhaseHUD
          engine="recall"
          phases={{
            labels: PHASES,
            current: comparing ? 1 : 0,
            badge: enough && !comparing ? `${count} de ${ideas.length} ideas` : null,
          }}
        />
      }
    >
      <div className="mx-auto w-full max-w-4xl px-4 pb-10 pt-6 md:px-8 md:pt-8">
        {!comparing ? (
          <WriteStep
            sessionId={session.id}
            topic={topic}
            text={text}
            found={found}
            onText={setText}
            onDone={() => setComparing(true)}
          />
        ) : enough ? (
          <CompareStep
            sessionId={session.id}
            text={text}
            found={found}
            onBack={() => setComparing(false)}
          />
        ) : (
          <NotesStep topic={topic} onBack={() => setComparing(false)} />
        )}
      </div>
    </SessionShell>
  );
}

// ── Recuerda ─────────────────────────────────────────────────

function WriteStep({
  sessionId,
  topic,
  text,
  found,
  onText,
  onDone,
}: {
  sessionId: string;
  topic: SparkTopic;
  text: string;
  found: Idea[];
  onText: (text: string) => void;
  onDone: () => void;
}) {
  const ref = useGrowingField(text);
  const [hints, setHints] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const empty = !text.trim();
  const hint = recallHint(found, topic.title, hints);

  const compare = async (event?: FormEvent) => {
    event?.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await sendJson("PUT", `/api/sessions/${sessionId}/recall`, { text: text.trim() || NOTHING });
      window.scrollTo({ top: 0 });
      onDone();
    } catch (err) {
      toast.error(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <ChallengeCard engine="recall" label="Sin mirar tus apuntes">
      <h1 className={TITLE}>
        ¿Qué recuerdas {topic.part ? `de «${topic.part.title}»` : ofTopic(topic.title)}?
      </h1>
      <p className={LEAD}>
        {topic.part && `Hoy toca la parte ${topic.part.number} de ${topic.part.total} de tus apuntes. `}
        Escribe todo lo que te salga, con tus palabras y en cualquier orden.{" "}
        {found.length
          ? "Las luces se encienden con cada idea de tus apuntes que aparece."
          : "Después lo comparas con tus apuntes."}
      </p>

      <form onSubmit={(e) => void compare(e)}>
        {found.length > 0 && <Lights found={found} />}
        <Textarea
          ref={ref}
          value={text}
          rows={7}
          maxLength={MAX_ANSWER_CHARS}
          disabled={busy}
          aria-label={`Lo que recuerdas ${ofTopic(topic.title)}`}
          placeholder="Definiciones, ejemplos, fechas, para qué sirve, qué lo causa…"
          onChange={(e) => onText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void compare(e);
          }}
          className="mt-5 max-h-[55vh] min-h-[190px] overflow-y-auto text-[16px]"
          style={{ borderColor: hexToRgba(theme.accent, 0.24) }}
        />

        {hints.length > 0 && (
          <p className="mt-4 flex flex-wrap items-center gap-2 text-[14px] text-ink-secondary" aria-live="polite">
            Te falta algo sobre:
            {hints.map((word) => (
              <span
                key={word}
                className="engine-bubble-rise rounded-full px-3 py-1 text-[14px] font-semibold"
                style={{ background: hexToRgba(theme.accent, 0.1), color: theme.ink }}
              >
                {word}
              </span>
            ))}
          </p>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          {hint ? (
            <Button type="button" variant="ghost" disabled={busy} onClick={() => setHints([...hints, hint])}>
              <Lightbulb className="h-4 w-4" strokeWidth={1.5} />
              {hints.length ? "Otra pista" : "Dame una pista"}
            </Button>
          ) : (
            <span />
          )}
          <Button
            type="submit"
            size="lg"
            variant={empty ? "outline" : "default"}
            disabled={busy}
            className={empty ? undefined : "text-white"}
            style={empty ? undefined : { background: theme.coachGradient }}
          >
            {busy ? "Un momento…" : empty ? "No recuerdo nada" : "Comparar con mis apuntes"}
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Button>
        </div>
      </form>
    </ChallengeCard>
  );
}

/** Una luz por idea de los apuntes: se enciende cuando aparece en el texto. */
function Lights({ found }: { found: Idea[] }) {
  const count = found.filter((idea) => idea.remembered).length;
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2.5">
      <div aria-hidden className="flex flex-wrap gap-1.5">
        {found.map(({ remembered }, i) => (
          <span
            key={i}
            className={cn(
              "inline-flex h-7 w-7 items-center justify-center rounded-full border transition-all duration-500 ease-spring",
              remembered ? "border-transparent text-white" : "scale-90 text-transparent",
            )}
            style={
              remembered
                ? { background: theme.coachGradient, boxShadow: `0 4px 14px ${hexToRgba(theme.accent, 0.4)}` }
                : { background: hexToRgba(theme.accent, 0.05), borderColor: hexToRgba(theme.accent, 0.2) }
            }
          >
            <Check className="h-4 w-4" strokeWidth={1.5} />
          </span>
        ))}
      </div>
      <p className="text-[14px] font-medium text-ink-secondary" aria-live="polite">
        {count === found.length
          ? "Están todas"
          : count
            ? `Van ${count} de ${found.length} ideas`
            : `${found.length} ideas por encontrar`}
      </p>
    </div>
  );
}

// ── Compara ──────────────────────────────────────────────────

function CompareStep({
  sessionId,
  text,
  found,
  onBack,
}: {
  sessionId: string;
  text: string;
  found: Idea[];
  onBack: () => void;
}) {
  const router = useRouter();
  const [marks, setMarks] = useState<Record<string, boolean>>({});
  const [removed, setRemoved] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const ideas = found
    .filter((idea) => !removed.includes(idea.text))
    .map((idea) => ({ ...idea, remembered: marks[idea.text] ?? idea.remembered }));
  const count = ideas.filter((idea) => idea.remembered).length;
  const missing = ideas.length - count;

  const remove = (idea: string) => {
    setRemoved((all) => [...all, idea]);
    toast("Esa idea ya no cuenta.", {
      action: { label: "Deshacer", onClick: () => setRemoved((all) => all.filter((i) => i !== idea)) },
    });
  };

  const finish = async () => {
    setBusy(true);
    try {
      await sendJson("POST", `/api/sessions/${sessionId}/recall`, { ideas });
      router.replace(`/sessions/${sessionId}/summary`);
    } catch (err) {
      setBusy(false);
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="engine-card-rise">
      <h1 className={TITLE}>Esto dicen tus apuntes</h1>
      <p className={LEAD}>
        Marqué lo que encontré en tu texto. Toca las ideas que también recordaste, aunque lo dijeras de otra forma.
      </p>

      {text.trim() && (
        <details className="group mt-5 rounded-2xl border border-black/[0.06] bg-white/80">
          <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3 text-[14px] [&::-webkit-details-marker]:hidden">
            <span className="shrink-0 font-semibold text-ink">Lo que escribiste</span>
            <span className="min-w-0 flex-1 truncate text-ink-secondary group-open:invisible">{text}</span>
            <ChevronDown
              className="h-4 w-4 shrink-0 text-ink-tertiary transition-transform group-open:rotate-180"
              strokeWidth={1.5}
              aria-hidden
            />
          </summary>
          <p className="whitespace-pre-wrap px-4 pb-4 text-[15px] leading-relaxed text-ink">{text}</p>
        </details>
      )}

      <ul className="mt-5 flex flex-col gap-2.5">
        {ideas.map((idea) => (
          <IdeaRow
            key={idea.text}
            idea={idea}
            onToggle={() => setMarks({ ...marks, [idea.text]: !idea.remembered })}
            onRemove={ideas.length > 1 ? () => remove(idea.text) : undefined}
          />
        ))}
      </ul>

      <div className="sticky bottom-[calc(1rem+env(safe-area-inset-bottom))] z-20 mt-6">
        <div className="flex items-center gap-4 rounded-[28px] border border-black/[0.08] bg-white/95 p-2.5 pl-5 shadow-lift backdrop-blur-xl">
          <p className="min-w-0 flex-1 leading-tight" aria-live="polite">
            <span className="block text-[15px] font-semibold text-ink">
              {count} de {ideas.length} ideas
            </span>
            <span className="mt-0.5 block text-[13px] leading-snug text-ink-secondary">
              {missing === 0
                ? "Salieron todas"
                : missing === 1
                  ? "La que falta se guarda en una tarjeta"
                  : `Las ${missing} que faltan se guardan en tarjetas`}
            </span>
          </p>
          <Button
            size="lg"
            disabled={busy}
            onClick={() => void finish()}
            className="shrink-0 px-5 text-white sm:px-7"
            style={{ background: theme.coachGradient }}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />}
            {busy ? "Guardando…" : "Ver resultado"}
          </Button>
        </div>
      </div>
      <BackButton onClick={onBack} disabled={busy}>
        Seguir escribiendo
      </BackButton>
    </div>
  );
}

function IdeaRow({
  idea,
  onToggle,
  onRemove,
}: {
  idea: Idea;
  onToggle: () => void;
  onRemove?: () => void;
}) {
  const { text, remembered } = idea;
  return (
    <li
      className="flex items-start rounded-2xl border transition-colors"
      style={{
        borderColor: remembered ? hexToRgba(theme.accent, 0.45) : "rgba(0,0,0,0.08)",
        background: remembered ? hexToRgba(theme.accent, 0.06) : "rgba(255,255,255,0.9)",
      }}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={remembered}
        onClick={onToggle}
        className="flex min-w-0 flex-1 items-start gap-3.5 rounded-2xl p-4 text-left"
      >
        <span
          aria-hidden
          className="mt-px inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-white transition-colors"
          style={{
            borderColor: remembered ? "transparent" : "rgba(0,0,0,0.18)",
            background: remembered ? theme.accent : "transparent",
          }}
        >
          {remembered && <Check className="h-4 w-4" strokeWidth={1.5} />}
        </span>
        <span className="min-w-0 break-words text-[15px] leading-relaxed text-ink md:text-[16px]">{text}</span>
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Quitar esta idea"
          title="Quitar: no es importante"
          className="m-1.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-tertiary transition-colors hover:bg-black/[0.05] hover:text-ink"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      )}
    </li>
  );
}

// ── Sin apuntes ──────────────────────────────────────────────

/** El tema no tiene con qué comparar: se pegan los apuntes aquí mismo. */
function NotesStep({ topic, onBack }: { topic: SparkTopic; onBack: () => void }) {
  const router = useRouter();
  const [notes, setNotes] = useDraft(`${topic.id}:apuntes`);
  const upload = useNotesFile();
  const [saving, setSaving] = useState(false);
  const [loading, startLoading] = useTransition();
  const busy = saving || loading;
  const added = [notes.trim(), upload.file?.text].filter(Boolean).join("\n\n");

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (splitIdeas(`${topic.summary ?? ""}\n${added}`).length < MIN_IDEAS) {
      toast.error("Necesito un poco más: al menos tres ideas completas para comparar.");
      return;
    }
    setSaving(true);
    try {
      await sendJson("PATCH", `/api/topics/${topic.id}`, { add_notes: added });
      setNotes("");
      window.scrollTo({ top: 0 });
      // Al volver a cargar llegan las ideas con que se compara.
      startLoading(() => router.refresh());
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <ChallengeCard engine="recall" label="Falta con qué comparar">
        <h1 className={TITLE}>Trae tus apuntes {ofTopic(topic.title)}</h1>
        <p className={LEAD}>
          Pégalos o sube un archivo. Quedan guardados en el tema y sirven para todos los métodos.
        </p>
        <form {...upload.dropZone} onSubmit={(e) => void save(e)}>
          <Textarea
            value={notes}
            rows={9}
            maxLength={MAX_NOTES}
            disabled={busy}
            aria-label={`Tus apuntes ${ofTopic(topic.title)}`}
            placeholder="Pega aquí el texto"
            onChange={(e) => setNotes(e.target.value)}
            className={cn(
              "mt-5 max-h-[55vh] overflow-y-auto text-[16px]",
              upload.file ? "min-h-[88px]" : "min-h-[220px]",
            )}
            style={{ borderColor: hexToRgba(theme.accent, upload.dropping ? 0.8 : 0.24) }}
          />
          <NotesFileCard notes={upload} disabled={busy} className="mt-3" />
          <div className="mt-5 flex flex-wrap justify-between gap-3">
            {upload.file ? <span /> : <NotesFileButton notes={upload} disabled={busy} className="h-12" />}
            <Button
              type="submit"
              size="lg"
              disabled={busy || upload.reading || !added}
              className="w-full text-white sm:w-auto"
              style={{ background: theme.coachGradient }}
            >
              {busy ? "Guardando…" : "Guardar y comparar"}
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Button>
          </div>
        </form>
      </ChallengeCard>
      <BackButton onClick={onBack} disabled={busy}>
        Seguir escribiendo
      </BackButton>
    </>
  );
}

function BackButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled: boolean;
  children: ReactNode;
}) {
  return (
    <div className="mt-3 flex justify-center">
      <Button variant="ghost" size="sm" onClick={onClick} disabled={disabled}>
        <PencilLine className="h-4 w-4" strokeWidth={1.5} />
        {children}
      </Button>
    </div>
  );
}
