"use client";

import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";

import { hexToRgba } from "@/lib/utils/color";
import { useDraft } from "@/lib/utils/use-draft";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { MAX_ANSWER_CHARS } from "@/modules/spark/conversation";
import { getEngineTheme } from "@/modules/spark/engines/themes";
import type { LearningEngine } from "@/modules/spark/types";

interface AnswerBoxProps {
  engine: LearningEngine;
  /** Identifica la pregunta: el borrador se guarda por separado para cada una. */
  draftKey: string;
  label: string;
  placeholder: string;
  cta: string;
  busy: boolean;
  /** Lo que falta elegir antes de enviar: mientras tanto, lo dice el botón. */
  missing?: string | null;
  /** Va entre la etiqueta y el campo (elegir una jugada, por ejemplo). */
  children?: ReactNode;
  /** Acción secundaria, a la izquierda del botón. */
  secondary?: ReactNode;
  /** Devuelve false si la respuesta no se guardó: el texto se conserva. */
  onSubmit: (text: string) => Promise<boolean>;
}

/** Caja para responder, igual en todos los métodos. */
export function AnswerBox(props: AnswerBoxProps) {
  return <Box key={props.draftKey} {...props} />;
}

function Box({
  engine,
  draftKey,
  label,
  placeholder,
  cta,
  busy,
  missing,
  children,
  secondary,
  onSubmit,
}: AnswerBoxProps) {
  const theme = getEngineTheme(engine);
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useDraft(draftKey);
  const ready = text.trim().length > 0 && !busy && !missing;

  // Con teclado físico se puede escribir de inmediato. En el teléfono no: el
  // teclado taparía la pregunta que se acaba de recibir.
  useEffect(() => {
    if (window.matchMedia?.("(pointer: fine)").matches) ref.current?.focus({ preventScroll: true });
  }, []);

  // El campo crece con el texto.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [text]);

  const submit = async () => {
    if (ready && (await onSubmit(text.trim()))) setText("");
  };

  return (
    <form
      className="mt-6 flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {children}
      <label htmlFor={id} className="text-[13px] font-semibold text-ink-secondary">
        {label}
      </label>
      <Textarea
        id={id}
        ref={ref}
        value={text}
        rows={4}
        maxLength={MAX_ANSWER_CHARS}
        disabled={busy}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            void submit();
          }
        }}
        className="max-h-[45vh] min-h-[116px] overflow-y-auto text-[16px] md:text-[15px]"
        style={{ borderColor: hexToRgba(theme.accent, 0.24) }}
      />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {secondary}
        <span className="ml-auto hidden text-[12px] text-ink-tertiary [@media(pointer:fine)]:inline">
          ⌘ + Enter
        </span>
        <Button
          type="submit"
          disabled={!ready}
          className="w-full text-white sm:w-auto"
          style={{ background: theme.coachGradient }}
        >
          {busy ? "Enviando…" : (missing ?? cta)}
          <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
        </Button>
      </div>
    </form>
  );
}
