"use client";

import { useEffect, useState } from "react";
import { Check, ChevronDown, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils/cn";

import type { SparkTopic, TopicMaterial } from "@/modules/spark/types";

/**
 * Con qué apuntes de Kairos se entrena. Vacío es toda la materia; marcar uno
 * marca también sus subpáginas.
 */
export function TopicMaterialPicker({
  topic,
  selected,
  onChange,
}: {
  topic: SparkTopic;
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
}) {
  const [materials, setMaterials] = useState<TopicMaterial[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/topics/${topic.id}/materials`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { materials: TopicMaterial[] }) => !cancelled && setMaterials(data.materials))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [topic.id]);

  // Sin apuntes que elegir, la sesión usa todo el tema: no hay nada que mostrar.
  if (failed || materials?.length === 0) return null;

  const toggle = (id: string) => {
    const next = new Set(selected);
    const include = !next.has(id);
    for (const note of withChildren(id, materials ?? [])) {
      if (include) next.add(note);
      else next.delete(note);
    }
    onChange(next);
  };

  return (
    <div className="rounded-2xl border border-black/[0.08] bg-white">
      <button
        type="button"
        aria-expanded={open}
        disabled={!materials}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left"
      >
        <span className="text-[14px] text-ink-secondary">
          Con{" "}
          <span className="font-semibold text-ink">
            {!selected.size
              ? "todos tus apuntes"
              : selected.size === 1
                ? "1 apunte"
                : `${selected.size} apuntes`}
          </span>
        </span>
        {materials ? (
          <span className="inline-flex items-center gap-1 text-[14px] font-semibold text-spark-deep">
            Elegir
            <ChevronDown
              className={cn("h-4 w-4 transition-transform", open && "rotate-180")}
              strokeWidth={1.5}
              aria-hidden
            />
          </span>
        ) : (
          <Loader2 className="h-4 w-4 animate-spin text-ink-tertiary" strokeWidth={1.5} />
        )}
      </button>
      {open && materials && (
        <ul className="max-h-[320px] overflow-y-auto border-t border-black/[0.06] p-2">
          <Row
            title="Todos los apuntes"
            detail={String(materials.length)}
            active={!selected.size}
            onClick={() => onChange(new Set())}
          />
          {materials.map((note) => (
            <Row
              key={note.id}
              title={note.title || "Sin título"}
              detail={note.word_count ? `${note.word_count} palabras` : "Vacío"}
              active={selected.has(note.id)}
              nested={note.parent_id !== null}
              onClick={() => toggle(note.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function Row({
  title,
  detail,
  active,
  nested = false,
  onClick,
}: {
  title: string;
  detail: string;
  active: boolean;
  nested?: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={active}
        onClick={onClick}
        className={cn(
          "flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left hover:bg-black/[0.03]",
          nested && "pl-8",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2",
            active ? "border-spark bg-spark text-white" : "border-black/[0.16]",
          )}
        >
          {active && <Check className="h-3 w-3" strokeWidth={1.5} />}
        </span>
        <span className="min-w-0 flex-1 truncate text-[15px] text-ink">{title}</span>
        <span className="shrink-0 text-[13px] text-ink-secondary">{detail}</span>
      </button>
    </li>
  );
}

function withChildren(id: string, materials: TopicMaterial[]): string[] {
  const children = materials.filter((m) => m.parent_id === id);
  return [id, ...children.flatMap((child) => withChildren(child.id, materials))];
}
