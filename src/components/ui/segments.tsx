"use client";

import { cn } from "@/lib/utils/cn";

/** Dos o tres vistas de lo mismo, a un toque una de otra. */
export function Segments<T extends string>({
  options,
  value,
  disabled,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  disabled?: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <div role="tablist" className="flex rounded-full bg-black/[0.05] p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={option.value === value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-9 flex-1 rounded-full text-[14px] font-semibold transition-colors",
            option.value === value ? "bg-white text-ink shadow-soft" : "text-ink-secondary hover:text-ink",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
