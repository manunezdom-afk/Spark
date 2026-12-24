"use client";

import { useState } from "react";
import { PencilLine } from "lucide-react";

import { cn } from "@/lib/utils/cn";

import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { ROLEPLAY_SCENARIOS } from "@/modules/spark/engines/scenarios";

export interface Scene {
  persona: string;
  scenario: string;
}

const CUSTOM = "custom";

/** Con quién hablarás en «Caso real», y en qué situación. */
export function ScenarioPicker({ onChange }: { onChange: (scene: Scene) => void }) {
  const [id, setId] = useState(ROLEPLAY_SCENARIOS[0].id);
  const [custom, setCustom] = useState<Scene>({ persona: "", scenario: "" });

  const editCustom = (patch: Partial<Scene>) => {
    const next = { ...custom, ...patch };
    setCustom(next);
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Personaje" className="grid gap-2 sm:grid-cols-2">
        {[
          ...ROLEPLAY_SCENARIOS,
          {
            id: CUSTOM,
            label: "Otra situación",
            description: "Tú escribes con quién hablas.",
            Icon: PencilLine,
            ...custom,
          },
        ].map(({ id: option, label, description, Icon, persona, scenario }) => {
          const active = option === id;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                setId(option);
                onChange({ persona, scenario });
              }}
              className={cn(
                "flex items-center gap-3 rounded-2xl border-2 bg-white p-3 text-left transition-colors",
                active ? "border-amber-600" : "border-black/[0.06] hover:border-black/[0.16]",
              )}
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-600/[0.12] text-amber-800">
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold text-ink">{label}</span>
                <span className="block text-[13px] leading-snug text-ink-secondary">{description}</span>
              </span>
            </button>
          );
        })}
      </div>
      {id === CUSTOM && (
        <div className="flex flex-col gap-4 rounded-2xl border border-black/[0.08] bg-white p-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="persona">¿Con quién hablas?</Label>
            <Textarea
              id="persona"
              rows={2}
              maxLength={400}
              autoFocus
              placeholder="Una paciente que no confía en el tratamiento"
              value={custom.persona}
              onChange={(e) => editCustom({ persona: e.target.value })}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="situacion">¿Qué está pasando? (opcional)</Label>
            <Textarea
              id="situacion"
              rows={2}
              maxLength={600}
              placeholder="Viene a la consulta con dudas y poco tiempo"
              value={custom.scenario}
              onChange={(e) => editCustom({ scenario: e.target.value })}
            />
          </div>
        </div>
      )}
    </div>
  );
}
