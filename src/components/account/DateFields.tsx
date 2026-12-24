"use client";

import { X } from "lucide-react";

import { dayKey } from "@/lib/time/days";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import type { ActiveProject } from "@/modules/spark/types";

export const EMPTY_DATE: ActiveProject = { name: "", type: "", deadline: "" };

/** Una prueba o entrega: de qué es y cuándo. */
export function DateFields({
  value,
  onChange,
  onRemove,
}: {
  value: ActiveProject;
  onChange: (value: ActiveProject) => void;
  onRemove?: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2 sm:flex-nowrap">
      <Input
        aria-label="Qué prueba o entrega es"
        placeholder="Prueba de Cálculo"
        maxLength={120}
        value={value.name}
        onChange={(e) => onChange({ ...value, name: e.target.value })}
        className="min-w-0 basis-full sm:basis-0 sm:grow"
      />
      <Input
        aria-label="Fecha"
        type="date"
        min={dayKey(new Date())}
        value={value.deadline ?? ""}
        onChange={(e) => onChange({ ...value, deadline: e.target.value })}
        className="min-w-0 flex-1 appearance-none sm:w-[172px] sm:flex-none"
      />
      {onRemove && (
        <Button type="button" variant="ghost" size="icon" aria-label="Quitar esta fecha" onClick={onRemove} className="h-11 w-11 shrink-0">
          <X className="h-4 w-4" strokeWidth={1.5} />
        </Button>
      )}
    </div>
  );
}
