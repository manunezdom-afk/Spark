"use client";

import { cn } from "@/lib/utils/cn";

import { Textarea } from "@/components/ui/textarea";

import { MAX_ANSWER_CHARS } from "@/modules/spark/conversation";
import type { TestAnswer, TestQuestion, TestType } from "@/modules/spark/types";

/** Cómo se responde una pregunta: eligiendo una opción o escribiendo. */
export function QuestionInput({
  question,
  testType,
  answer,
  onAnswer,
}: {
  question: TestQuestion;
  testType: TestType;
  answer: TestAnswer | undefined;
  onAnswer: (answer: TestAnswer) => void;
}) {
  if (testType === "desarrollo") {
    return (
      <Textarea
        aria-label="Tu respuesta"
        placeholder="Escribe tu respuesta…"
        value={answer?.text_answer ?? ""}
        maxLength={MAX_ANSWER_CHARS}
        rows={8}
        className="resize-y rounded-2xl bg-white p-4 text-[16px] leading-relaxed"
        onChange={(e) => onAnswer({ question_id: question.id, text_answer: e.target.value })}
      />
    );
  }

  const isBinary = testType === "verdadero_falso";
  return (
    <fieldset className={cn("grid gap-3", isBinary && "grid-cols-2")}>
      <legend className="sr-only">Elige una respuesta</legend>
      {question.options?.map((option, i) => (
        <label
          key={option}
          className={cn(
            "relative flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-black/[0.08] bg-white p-3.5 text-[16px] font-medium leading-snug text-ink transition-colors hover:border-black/[0.18] has-[:checked]:border-[color:var(--engine-accent)] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2",
            isBinary && "justify-center py-6 text-[18px]",
          )}
        >
          <input
            type="radio"
            name={`pregunta-${question.id}`}
            className="peer sr-only"
            checked={answer?.selected_index === i}
            onChange={() => onAnswer({ question_id: question.id, selected_index: i })}
          />
          {!isBinary && (
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-sunken text-[14px] font-semibold text-ink-secondary transition-colors peer-checked:bg-[color:var(--engine-accent)] peer-checked:text-white">
              {String.fromCharCode(65 + i)}
            </span>
          )}
          <span>{option.replace(/^[A-Z]\.\s*/, "")}</span>
        </label>
      ))}
    </fieldset>
  );
}
