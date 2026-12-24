"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { toast } from "sonner";

import { errorMessage, sendJson } from "@/lib/utils/request";

import { ERROR_TYPE_LABELS } from "@/modules/spark/engines/error-types";
import type { SparkErrorPattern } from "@/modules/spark/types";

/** Errores por corregir. «Ya lo superé» saca uno de la lista. */
export function ErrorPatternList({ errors }: { errors: SparkErrorPattern[] }) {
  const router = useRouter();
  const [solved, setSolved] = useState<string[]>([]);

  const setResolved = async (id: string, resolved: boolean) => {
    setSolved((ids) => (resolved ? [...ids, id] : ids.filter((i) => i !== id)));
    try {
      await sendJson("PATCH", `/api/errors/${id}`, { resolved });
      if (resolved) {
        toast.success("Superado", {
          action: { label: "Deshacer", onClick: () => void setResolved(id, false) },
        });
      }
      router.refresh();
    } catch (err) {
      setSolved((ids) => (resolved ? ids.filter((i) => i !== id) : [...ids, id]));
      toast.error(errorMessage(err));
    }
  };

  return (
    <ul className="flex flex-col divide-y divide-black/[0.05] rounded-3xl border border-black/[0.06] bg-white/80 shadow-soft">
      {errors
        .filter((e) => !solved.includes(e.id))
        .map((error) => (
          <li key={error.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:gap-5 md:p-5">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-amber-800">
                {ERROR_TYPE_LABELS[error.error_type]}
                {error.frequency > 1 && ` · te pasó ${error.frequency} veces`}
              </p>
              <p className="mt-0.5 text-[15px] leading-snug text-ink">{error.description}</p>
              {error.example && (
                <p className="mt-1 text-[14px] leading-snug text-ink-secondary">{error.example}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => void setResolved(error.id, true)}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 self-start rounded-full border border-black/[0.10] bg-white px-3.5 text-[13px] font-semibold text-ink-secondary transition-colors hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-800"
            >
              <Check className="h-4 w-4" strokeWidth={1.5} />
              Ya lo superé
            </button>
          </li>
        ))}
    </ul>
  );
}
