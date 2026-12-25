"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, ClipboardList, Loader2 } from "lucide-react";

import { hasNotes, methodsFor, type TopicOption } from "@/lib/spark/study-plan";

import { TopicMaterialPicker } from "@/components/topics/TopicMaterialPicker";
import { useStartSession } from "@/components/training/useStartSession";
import { Button } from "@/components/ui/button";

import {
  ENGINE_LABELS,
  ENGINE_TOPIC_LIMITS,
  METHOD_MINUTES,
  usesNova,
  type MethodEngine,
} from "@/modules/spark/engines/catalog";
import { ROLEPLAY_SCENARIOS } from "@/modules/spark/engines/scenarios";
import type { SessionIntensity, SessionObjective } from "@/modules/spark/types";

import { ChoiceChips } from "./ChoiceChips";
import { MethodPicker } from "./MethodPicker";
import { ScenarioPicker, type Scene } from "./ScenarioPicker";
import { SetupBar } from "./SetupBar";
import { SetupSection } from "./SetupSection";
import { TopicPicker } from "./TopicPicker";

const OBJECTIVES: { value: SessionObjective; label: string }[] = [
  { value: "comprender", label: "Entenderlo" },
  { value: "memorizar", label: "Recordarlo" },
  { value: "practicar", label: "Aplicarlo" },
  { value: "preparar_prueba", label: "Preparar una prueba" },
];

const INTENSITIES: { value: SessionIntensity; label: string }[] = [
  { value: "baja", label: "Suave" },
  { value: "media", label: "Normal" },
  { value: "alta", label: "Exigente" },
];

/** Todo lo que define una sesión, en una pantalla y con todo ya elegido. */
export function SessionSetup({
  options: initialOptions,
  initialTopics,
  initialEngine,
  withoutNova,
}: {
  options: TopicOption[];
  initialTopics: string[];
  /** El que venía elegido; sin él, se sigue la recomendación del tema. */
  initialEngine: MethodEngine | null;
  /** Nova no puede contestar ahora. */
  withoutNova: boolean;
}) {
  const { start, busy } = useStartSession();
  const [options, setOptions] = useState(initialOptions);
  const [selected, setSelected] = useState(initialTopics);
  const [chosen, setChosen] = useState(initialEngine);
  const [noteIds, setNoteIds] = useState<Set<string>>(new Set());
  const [scene, setScene] = useState<Scene>(ROLEPLAY_SCENARIOS[0]);
  const [objective, setObjective] = useState<SessionObjective>();
  const [intensity, setIntensity] = useState<SessionIntensity>();

  const topics = selected.flatMap((id) => options.find((o) => o.topic.id === id) ?? []);
  const recommended: MethodEngine | null =
    topics.length > 1 && !withoutNova
      ? "bridge_builder"
      : topics[0]
        ? methodsFor(topics[0], withoutNova)[0].engine
        : null;
  const engine = chosen ?? recommended ?? "socratic";
  const { min, max } = ENGINE_TOPIC_LIMITS[engine];
  // Los que sobran para este método no se pierden: vuelven si cambia.
  const used = topics.slice(0, max);
  const single = used.length === 1 ? used[0].topic : null;

  // Ajustar es decirle a Nova cómo preguntar.
  const adjustable = usesNova(engine);
  const detail =
    engine === "recall" && single && !hasNotes(single)
      ? `${ENGINE_LABELS.recall} · al final pegas tus apuntes`
      : `${ENGINE_LABELS[engine]} · ${METHOD_MINUTES[engine]} min`;

  const missing = min - used.length;
  const problem =
    missing > 0
      ? used.length
        ? "Elige otro tema para conectar"
        : min > 1
          ? `Elige ${min} temas para conectar`
          : "Elige un tema"
      : engine === "roleplay" && !scene.persona.trim()
        ? "Escribe con quién hablas"
        : null;

  const pick = (ids: string[]) => {
    setSelected(ids);
    setNoteIds(new Set());
  };

  return (
    <div className="flex flex-col gap-10">
      <SetupSection
        title={min > 1 ? "¿Qué temas quieres conectar?" : "¿Qué quieres entrenar?"}
        hint={max > 1 ? (min > 1 ? `Elige de ${min} a ${max}.` : `Puedes combinar hasta ${max}.`) : undefined}
      >
        <TopicPicker
          options={options}
          selected={used.map((o) => o.topic.id)}
          max={max}
          onChange={pick}
          onAdd={(option) => {
            setOptions([option, ...options]);
            pick(max === 1 ? [option.topic.id] : [...selected, option.topic.id].slice(-max));
          }}
        />
        {single && single.source_note_ids.length > 0 && (
          <div className="mt-3">
            <TopicMaterialPicker
              key={single.id}
              topic={single}
              selected={noteIds}
              onChange={setNoteIds}
            />
          </div>
        )}
      </SetupSection>

      <SetupSection title="¿Cómo?">
        <MethodPicker value={engine} recommended={recommended} onChange={setChosen} />
        {/* En el teléfono las pruebas no tienen pestaña propia: se llega desde aquí. */}
        <Link
          href={`/tests/new?${used.map((o) => `topic=${o.topic.id}`).join("&")}`}
          className="mt-5 flex items-center gap-3.5 rounded-3xl border border-black/[0.06] bg-white/80 p-4 md:hidden"
        >
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-800">
            <ClipboardList className="h-5 w-5" strokeWidth={1.5} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold tracking-tight text-ink">Mejor una prueba</span>
            <span className="mt-0.5 block text-[14px] leading-snug text-ink-secondary">
              Preguntas con nota para saber cuánto sabes.
            </span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-ink-tertiary" strokeWidth={1.5} aria-hidden />
        </Link>
      </SetupSection>

      {engine === "roleplay" && (
        <SetupSection title="¿Con quién vas a hablar?">
          <ScenarioPicker onChange={setScene} />
        </SetupSection>
      )}

      {adjustable && (
        <details className="group rounded-3xl border border-black/[0.06] bg-white/80">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-3xl px-5 py-4 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
            <span>
              Ajustar la sesión <span className="font-normal text-ink-secondary">(opcional)</span>
            </span>
            <ChevronDown
              className="h-5 w-5 text-ink-tertiary transition-transform group-open:rotate-180"
              strokeWidth={1.5}
              aria-hidden
            />
          </summary>
          <div className="flex flex-col gap-5 px-5 pb-5">
            <div>
              <p className="mb-2 text-[14px] font-medium text-ink-secondary">¿Para qué lo estudias?</p>
              <ChoiceChips label="Para qué" options={OBJECTIVES} value={objective} optional onChange={setObjective} />
            </div>
            <div>
              <p className="mb-2 text-[14px] font-medium text-ink-secondary">¿Qué tan exigente quieres a Nova?</p>
              <ChoiceChips label="Exigencia" options={INTENSITIES} value={intensity} optional onChange={setIntensity} />
            </div>
          </div>
        </details>
      )}

      <SetupBar
        title={problem ?? used.map((o) => o.topic.title).join(" + ")}
        detail={detail}
      >
        <Button
          variant="spark"
          size="lg"
          disabled={Boolean(problem) || busy}
          onClick={() =>
            void start({
              engine,
              topicIds: used.map((o) => o.topic.id),
              noteIds: noteIds.size ? [...noteIds] : undefined,
              ...(engine === "roleplay" && {
                persona: scene.persona.trim(),
                scenario: scene.scenario.trim() || undefined,
              }),
              ...(adjustable && { objective, intensity }),
            })
          }
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
              Preparando…
            </>
          ) : (
            <>
              Empezar
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </>
          )}
        </Button>
      </SetupBar>
    </div>
  );
}
