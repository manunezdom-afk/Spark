import type { ReactNode } from "react";
import { Check, ChevronDown, X } from "lucide-react";

import { cn } from "@/lib/utils/cn";

import { GradeChip } from "@/components/ui/grade-chip";

import type { TestQuestion, TestQuestionResult, TestType } from "@/modules/spark/types";

/** Revisión pregunta por pregunta: primero lo que falló, que es lo que enseña. */
export function TestReview({
  testType,
  questions,
  results,
}: {
  testType: TestType;
  questions: TestQuestion[];
  results: TestQuestionResult[];
}) {
  const items = questions.flatMap((question, i) => {
    const result = results.find((r) => r.question_id === question.id);
    return result ? [{ question, result, number: i + 1 }] : [];
  });
  const wrong = items.filter((item) => !item.result.correct);
  const right = items.filter((item) => item.result.correct);
  const list = (group: typeof items) => (
    <ul className="flex flex-col gap-3">
      {group.map((item) => (
        <ReviewItem key={item.question.id} written={testType === "desarrollo"} {...item} />
      ))}
    </ul>
  );

  return (
    <div className="mt-10 flex flex-col gap-8">
      {wrong.length > 0 && (
        <section>
          <h2 className="mb-3 text-[17px] font-semibold tracking-tight text-ink">
            Para corregir ({wrong.length})
          </h2>
          {list(wrong)}
        </section>
      )}
      {right.length > 0 && (
        <details className="group" open={wrong.length === 0}>
          <summary className="mb-3 inline-flex cursor-pointer list-none items-center gap-1.5 text-[17px] font-semibold tracking-tight text-ink [&::-webkit-details-marker]:hidden">
            Lo que acertaste ({right.length})
            <ChevronDown
              className="h-5 w-5 text-ink-tertiary transition-transform group-open:rotate-180"
              strokeWidth={1.5}
              aria-hidden
            />
          </summary>
          {list(right)}
        </details>
      )}
    </div>
  );
}

function ReviewItem({
  question,
  result,
  number,
  written,
}: {
  question: TestQuestion;
  result: TestQuestionResult;
  number: number;
  written: boolean;
}) {
  const { correct } = result;
  return (
    <li
      className={cn(
        "rounded-3xl border bg-white/90 p-5 shadow-soft md:p-6",
        correct ? "border-emerald-200" : "border-rose-200",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 text-[13px] font-semibold",
            correct ? "text-emerald-700" : "text-rose-700",
          )}
        >
          {correct ? <Check className="h-4 w-4" strokeWidth={1.5} /> : <X className="h-4 w-4" strokeWidth={1.5} />}
          Pregunta {number}
        </span>
        {written && <GradeChip score={result.score} />}
      </div>
      <p className="mt-2 text-[16px] font-semibold leading-snug text-ink">{question.text}</p>
      <dl className="mt-3 flex flex-col gap-2.5 text-[15px] leading-snug">
        {!(correct && !written) && (
          <Row label="Tu respuesta">{result.user_answer ?? "La dejaste en blanco"}</Row>
        )}
        {!written && result.correct_answer && (
          <Row label={correct ? "Tu respuesta" : "Correcta"} strong>
            {result.correct_answer}
          </Row>
        )}
        {written && result.user_answer && result.feedback && <Row label="Nova">{result.feedback}</Row>}
        {written && !correct && question.expected_concepts && question.expected_concepts.length > 0 && (
          <Row label="Se esperaba">{question.expected_concepts.join(", ")}</Row>
        )}
        {question.explanation && <Row label="Por qué">{question.explanation}</Row>}
      </dl>
    </li>
  );
}

function Row({ label, strong, children }: { label: string; strong?: boolean; children: ReactNode }) {
  return (
    <div className="sm:flex sm:gap-3">
      <dt className="shrink-0 text-[13px] font-medium text-ink-tertiary sm:w-28 sm:pt-px">{label}</dt>
      <dd className={cn("whitespace-pre-wrap", strong ? "font-semibold text-emerald-800" : "text-ink-secondary")}>
        {children}
      </dd>
    </div>
  );
}
