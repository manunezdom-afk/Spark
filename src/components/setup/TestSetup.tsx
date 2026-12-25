"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { isNovaOut } from "@/lib/spark/limits";
import type { TopicOption } from "@/lib/spark/study-plan";
import { cn } from "@/lib/utils/cn";
import { errorMessage, postJson } from "@/lib/utils/request";

import { NovaOut } from "@/components/account/NovaOut";
import { TEST_TYPES } from "@/components/tests/test-types";
import { Button } from "@/components/ui/button";

import { ENGINE_TOPIC_LIMITS } from "@/modules/spark/engines/catalog";
import type { TestType } from "@/modules/spark/types";

import { ChoiceChips } from "./ChoiceChips";
import { SetupBar } from "./SetupBar";
import { SetupSection } from "./SetupSection";
import { TopicPicker } from "./TopicPicker";

const TYPES = Object.keys(TEST_TYPES) as TestType[];

/** De qué, de qué tipo y cuántas preguntas. Todo viene elegido. */
export function TestSetup({
  options: initialOptions,
  initialTopics,
}: {
  options: TopicOption[];
  initialTopics: string[];
}) {
  const router = useRouter();
  const [options, setOptions] = useState(initialOptions);
  const [selected, setSelected] = useState(initialTopics);
  const [type, setType] = useState<TestType>("alternativas");
  const [count, setCount] = useState(TEST_TYPES.alternativas.defaultCount);
  const [busy, setBusy] = useState(false);
  /** Nova no puede escribirla: el aviso se queda con lo que sí se puede hacer. */
  const [blocked, setBlocked] = useState<string | null>(null);

  const info = TEST_TYPES[type];
  const { max } = ENGINE_TOPIC_LIMITS.test_alternativas;
  const topics = selected.flatMap((id) => options.find((o) => o.topic.id === id)?.topic ?? []);
  const names = topics.map((topic) => topic.title);

  const generate = async () => {
    setBusy(true);
    setBlocked(null);
    try {
      const { session_id } = await postJson<{ session_id: string }>("/api/tests/generate", {
        topic_ids: selected,
        test_type: type,
        question_count: count,
      });
      router.push(`/tests/${session_id}/take`);
    } catch (err) {
      setBusy(false);
      const problem = errorMessage(err);
      if (isNovaOut(problem)) setBlocked(problem);
      else toast.error(problem);
    }
  };

  return (
    <div className="flex flex-col gap-10">
      <SetupSection title="¿De qué quieres la prueba?" hint={`Puedes mezclar hasta ${max} temas.`}>
        <TopicPicker
          options={options}
          selected={selected}
          max={max}
          onChange={setSelected}
          onAdd={(option) => {
            setOptions([option, ...options]);
            setSelected([...selected, option.topic.id].slice(-max));
          }}
        />
      </SetupSection>

      <SetupSection title="¿De qué tipo?">
        <div role="radiogroup" aria-label="Tipo de prueba" className="grid gap-2.5 md:grid-cols-3">
          {TYPES.map((option) => {
            const { Icon, label, description, defaultCount } = TEST_TYPES[option];
            const active = option === type;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setType(option);
                  setCount(defaultCount);
                }}
                className={cn(
                  "flex items-start gap-3.5 rounded-3xl border-2 p-4 text-left transition-colors md:flex-col",
                  active
                    ? "border-green-600 bg-green-600/[0.06]"
                    : "border-black/[0.06] bg-white hover:border-black/[0.16]",
                )}
              >
                <span
                  className={cn(
                    "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
                    active ? "bg-green-700 text-white" : "bg-green-600/[0.12] text-green-800",
                  )}
                >
                  {active ? (
                    <Check className="h-5 w-5" strokeWidth={1.5} aria-hidden />
                  ) : (
                    <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
                  )}
                </span>
                <span>
                  <span className="block text-[16px] font-semibold tracking-tight text-ink">{label}</span>
                  <span className="mt-0.5 block text-[14px] leading-snug text-ink-secondary">
                    {description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </SetupSection>

      <SetupSection title="¿Cuántas preguntas?">
        <ChoiceChips
          label="Cantidad de preguntas"
          options={info.counts.map((n) => ({ value: n, label: String(n) }))}
          value={count}
          onChange={(n) => n && setCount(n)}
        />
      </SetupSection>

      {blocked && <NovaOut message={blocked} topics={topics} />}

      <SetupBar
        title={busy ? "Nova está escribiendo tus preguntas…" : names.join(" + ") || "Elige un tema"}
        detail={`${info.label} · ${count} ${count === 1 ? "pregunta" : "preguntas"} · ${Math.max(1, Math.round((count * info.secondsPerQuestion) / 60))} min`}
      >
        <Button
          variant="spark"
          size="lg"
          disabled={!selected.length || busy}
          onClick={() => void generate()}
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
              Creando…
            </>
          ) : (
            <>
              Crear prueba
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </>
          )}
        </Button>
      </SetupBar>
    </div>
  );
}
