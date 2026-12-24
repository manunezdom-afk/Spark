"use client";

import { useId, useState, type RefObject } from "react";
import { Lightbulb } from "lucide-react";

import { CARD_LIMITS } from "@/lib/spark/cards";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface CardDraft {
  front: string;
  back: string;
  hint: string;
}

export const EMPTY_CARD: CardDraft = { front: "", back: "", hint: "" };

export const isComplete = (card: CardDraft) => Boolean(card.front.trim() && card.back.trim());

/** Pregunta, respuesta y, si hace falta, una pista. */
export function CardFields({
  value,
  disabled,
  frontRef,
  onChange,
  onSubmit,
}: {
  value: CardDraft;
  disabled?: boolean;
  frontRef?: RefObject<HTMLTextAreaElement | null>;
  onChange: (value: CardDraft) => void;
  onSubmit: () => void;
}) {
  const id = useId();
  const [withHint, setWithHint] = useState(Boolean(value.hint));
  const set = (patch: Partial<CardDraft>) => onChange({ ...value, ...patch });

  return (
    <div
      className="flex flex-col gap-4"
      onKeyDown={(e) => {
        if (e.key !== "Enter" || !(e.metaKey || e.ctrlKey)) return;
        e.preventDefault();
        if (isComplete(value)) onSubmit();
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-front`}>Pregunta</Label>
        <Textarea
          ref={frontRef as RefObject<HTMLTextAreaElement>}
          id={`${id}-front`}
          value={value.front}
          rows={2}
          maxLength={CARD_LIMITS.front}
          autoFocus
          disabled={disabled}
          placeholder="¿Por qué se condensan los cromosomas?"
          className="min-h-0"
          onChange={(e) => set({ front: e.target.value })}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-back`}>Respuesta</Label>
        <Textarea
          id={`${id}-back`}
          value={value.back}
          rows={3}
          maxLength={CARD_LIMITS.back}
          disabled={disabled}
          placeholder="Para repartirse sin enredarse cuando la célula se divide."
          onChange={(e) => set({ back: e.target.value })}
        />
      </div>
      {withHint ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-hint`}>Pista (opcional)</Label>
          <Input
            id={`${id}-hint`}
            value={value.hint}
            maxLength={CARD_LIMITS.hint}
            disabled={disabled}
            placeholder="Piensa en un ovillo de lana"
            onChange={(e) => set({ hint: e.target.value })}
          />
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => setWithHint(true)}
          className="-mt-1 inline-flex items-center gap-1.5 self-start rounded-full py-1 pr-3 text-[14px] font-medium text-ink-secondary hover:text-ink"
        >
          <Lightbulb className="h-4 w-4" strokeWidth={1.5} aria-hidden />
          Agregar una pista
        </button>
      )}
    </div>
  );
}
