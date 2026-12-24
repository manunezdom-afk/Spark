"use client";

import { cn } from "@/lib/utils/cn";

/** Opciones cortas en una fila. Con `optional`, tocar la elegida la quita. */
export function ChoiceChips<T extends string | number>({
  label,
  options,
  value,
  optional = false,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | undefined;
  optional?: boolean;
  onChange: (value: T | undefined) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(active && optional ? undefined : option.value)}
            className={cn(
              "h-11 min-w-[52px] rounded-full border px-4 text-[14px] font-semibold transition-colors",
              active
                ? "border-foreground bg-foreground text-background"
                : "border-black/[0.10] bg-white text-ink-secondary hover:border-black/[0.25] hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
