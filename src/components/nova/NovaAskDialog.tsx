"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  ArrowUp,
  Compass,
  GraduationCap,
  Layers,
  Loader2,
  ScrollText,
  SearchCheck,
  Shuffle,
  Timer,
  type LucideIcon,
} from "lucide-react";

import { useNovaContext } from "@/lib/nova/context";
import { errorMessage, postJson } from "@/lib/utils/request";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { RichText } from "@/components/ui/rich-text";

import { NovaMark } from "./NovaMark";

interface Exchange {
  question: string;
  answer: string;
  /** Adónde ir después de leer la respuesta. */
  next?: { href: string; label: string };
}

type Ask =
  | { kind: "question"; text: string }
  | { kind: "study"; mode: "summary" | "explain" | "weakpoints" }
  | { kind: "cards" };

interface Shortcut {
  Icon: LucideIcon;
  label: string;
  ask: Ask;
}

const TOPIC_SHORTCUTS: Shortcut[] = [
  { Icon: ScrollText, label: "Resúmelo", ask: { kind: "study", mode: "summary" } },
  { Icon: GraduationCap, label: "Explícamelo como profesor", ask: { kind: "study", mode: "explain" } },
  { Icon: SearchCheck, label: "Busca mis puntos débiles", ask: { kind: "study", mode: "weakpoints" } },
  { Icon: Layers, label: "Crea 6 tarjetas para repasar", ask: { kind: "cards" } },
];

const GENERAL_SHORTCUTS: Shortcut[] = [
  {
    Icon: Compass,
    label: "¿Qué me conviene estudiar hoy?",
    ask: { kind: "question", text: "¿Qué me conviene estudiar hoy, y con qué método?" },
  },
  {
    Icon: Shuffle,
    label: "¿Qué método me sirve más?",
    ask: { kind: "question", text: "¿Qué método de Spark me sirve más ahora mismo? Explícame por qué." },
  },
  {
    Icon: Timer,
    label: "Me cuesta empezar",
    ask: { kind: "question", text: "Me cuesta empezar a estudiar. Dame un primer paso de dos minutos." },
  },
];

const TRAIN = { href: "/sessions/new", label: "Entrenar" };

export function NovaAskDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { topicId, label } = useNovaContext();
  const pathname = usePathname();
  const [text, setText] = useState("");
  const [thread, setThread] = useState<Exchange[]>([]);
  const [asking, setAsking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef<HTMLDivElement>(null);

  // En otra pantalla se habla de otra cosa.
  useEffect(() => {
    setThread([]);
    setError(null);
  }, [pathname]);

  // Cada pregunta sube arriba, para leer su respuesta desde el comienzo.
  useEffect(() => {
    latest.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [thread.length, asking]);

  const run = async (question: string, ask: Ask) => {
    if (asking) return;
    setAsking(question);
    setError(null);
    setText("");
    try {
      const exchange = await request(ask);
      setThread((t) => [...t, { question, ...exchange }]);
    } catch (err) {
      setError(errorMessage(err));
      if (ask.kind === "question") setText(ask.text);
    } finally {
      setAsking(null);
    }
  };

  const request = async (ask: Ask): Promise<Omit<Exchange, "question">> => {
    if (ask.kind === "cards") {
      const { created } = await postJson<{ created: number }>("/api/nova/flashcards", { topicId, count: 6 });
      return {
        answer: created
          ? `Listo: ${created === 1 ? "agregué una tarjeta" : `agregué ${created} tarjetas`} a tu repaso de hoy.`
          : "Ya tenías todas las tarjetas que saco de estos apuntes. Agrega más material y te hago otras.",
        next: created
          ? { href: `/flashcards/review?topic=${topicId}`, label: "Repasarlas" }
          : { href: `/flashcards/${topicId}`, label: "Ver tus tarjetas" },
      };
    }
    const train = topicId ? { ...TRAIN, href: `${TRAIN.href}?topic=${topicId}` } : TRAIN;
    if (ask.kind === "study") {
      const { answer } = await postJson<{ answer: string }>("/api/nova/summarize", { topicId, mode: ask.mode });
      return { answer, next: train };
    }
    const { answer } = await postJson<{ answer: string }>("/api/nova/ask", {
      question: ask.text,
      topicId,
      label,
      history: thread.map(({ question, answer: previous }) => ({ question, answer: previous })),
    });
    return { answer, next: train };
  };

  const last = thread.at(-1);
  const shortcuts = (topicId ? TOPIC_SHORTCUTS : GENERAL_SHORTCUTS).filter(
    (shortcut) => !thread.some(({ question }) => question === shortcut.label),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-w-xl flex-col gap-0 overflow-hidden p-0 sm:p-0">
        <header className="flex items-center gap-3 border-b border-black/[0.06] px-5 py-4 pr-14">
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white"
            style={{ background: "var(--gradient-nova)" }}
          >
            <NovaMark size={17} variant="filled" />
          </span>
          <div className="min-w-0">
            <DialogTitle className="pr-0 text-[17px]">Pregúntale a Nova</DialogTitle>
            <DialogDescription className="truncate text-[14px] leading-snug">{label}</DialogDescription>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
          {!last && !asking && (
            <ul className="flex flex-col gap-2">
              {shortcuts.map((shortcut) => (
                <li key={shortcut.label}>
                  <button
                    type="button"
                    onClick={() => void run(shortcut.label, shortcut.ask)}
                    className="flex w-full items-center gap-3 rounded-2xl border border-black/[0.06] bg-white px-4 py-3.5 text-left text-[15px] font-medium text-ink transition-colors hover:border-nova/40 hover:bg-nova-soft"
                  >
                    <shortcut.Icon className="h-[18px] w-[18px] shrink-0 text-nova" strokeWidth={1.5} aria-hidden />
                    {shortcut.label}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-col gap-7">
            {thread.map(({ question, answer }, i) => (
              <div
                key={i}
                ref={!asking && i === thread.length - 1 ? latest : undefined}
                className="flex scroll-mt-5 flex-col gap-3"
              >
                <p className="ml-auto max-w-[85%] text-right text-[14px] font-medium text-ink-secondary">
                  {question}
                </p>
                <RichText text={answer} className="text-[15px] text-ink" />
              </div>
            ))}
            {asking && (
              <div ref={latest} className="flex scroll-mt-5 flex-col gap-3">
                <p className="ml-auto max-w-[85%] text-right text-[14px] font-medium text-ink-secondary">
                  {asking}
                </p>
                <p role="status" className="flex items-center gap-2 text-[15px] text-ink-secondary">
                  <Loader2 className="h-4 w-4 animate-spin text-nova" strokeWidth={1.5} />
                  Nova está pensando…
                </p>
              </div>
            )}
          </div>
          {last && !asking && (
            <div className="mt-5 flex flex-wrap gap-2">
              {last.next && (
                <Link
                  href={last.next.href}
                  onClick={() => onOpenChange(false)}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[14px] font-semibold text-white transition-colors hover:bg-ink/85"
                >
                  {last.next.label}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
              )}
              {shortcuts.map((shortcut) => (
                <button
                  key={shortcut.label}
                  type="button"
                  onClick={() => void run(shortcut.label, shortcut.ask)}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-nova/25 bg-white px-4 text-[14px] font-medium text-ink transition-colors hover:border-nova/50 hover:bg-nova-soft"
                >
                  <shortcut.Icon className="h-4 w-4 text-nova" strokeWidth={1.5} aria-hidden />
                  {shortcut.label}
                </button>
              ))}
            </div>
          )}
          {error && (
            <p role="alert" className="mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-[14px] text-rose-800">
              {error}
            </p>
          )}
        </div>

        <form
          className="flex items-end gap-2 border-t border-black/[0.06] p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) void run(text.trim(), { kind: "question", text: text.trim() });
          }}
        >
          <textarea
            aria-label="Tu pregunta para Nova"
            value={text}
            rows={1}
            maxLength={2000}
            placeholder={topicId ? "Pregunta algo de este tema" : "Escribe tu pregunta"}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            className="max-h-32 min-h-[46px] flex-1 resize-none rounded-2xl border border-transparent bg-surface-subtle px-4 py-2.5 text-[16px] leading-snug text-ink outline-none transition-colors [field-sizing:content] placeholder:text-ink-tertiary focus:border-nova/40 focus:bg-white"
          />
          <button
            type="submit"
            disabled={!text.trim() || asking !== null}
            aria-label="Preguntar"
            className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full text-white transition-opacity disabled:opacity-40"
            style={{ background: "var(--gradient-nova)" }}
          >
            <ArrowUp className="h-5 w-5" strokeWidth={1.5} />
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
