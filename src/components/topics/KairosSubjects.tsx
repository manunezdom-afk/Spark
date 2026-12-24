"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { KAIROS_URL } from "@/lib/spark/ecosystem";
import { errorMessage, postJson } from "@/lib/utils/request";

import { Button } from "@/components/ui/button";

import type { KairosSubjectOption } from "@/app/api/bridge/kairos/route";

interface Kairos {
  connected: boolean;
  subjects: KairosSubjectOption[];
}

/** Tus materias de Kairos, para traer a Spark las que falten. */
export function KairosSubjects() {
  const router = useRouter();
  const [kairos, setKairos] = useState<Kairos | null>(null);
  const [failed, setFailed] = useState(false);
  const [added, setAdded] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/bridge/kairos")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: Kairos) => setKairos(data))
      .catch(() => setFailed(true));
  }, []);

  const add = async (subject: KairosSubjectOption) => {
    setBusy(subject.id);
    try {
      await postJson("/api/topics", {
        title: subject.name,
        category: subject.term,
        source_note_ids: subject.note_ids,
        kairos_subject_id: subject.id,
        kairos_color: subject.color,
      });
      setAdded((ids) => [...ids, subject.id]);
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  if (failed) {
    return (
      <p className="py-6 text-[15px] text-ink-secondary">
        No pude leer tus materias de Kairos. Cierra e intenta de nuevo.
      </p>
    );
  }
  if (!kairos) {
    return (
      <p className="flex items-center gap-2 py-6 text-[15px] text-ink-secondary">
        <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
        Buscando tus materias…
      </p>
    );
  }
  if (!kairos.subjects.length) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-2xl bg-surface-subtle p-5">
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          {kairos.connected
            ? "Todavía no tienes materias en Kairos. Cuando crees una, aparecerá aquí sola."
            : "Kairos es la app de apuntes hermana de Spark. Si la usas con este mismo correo, tus materias aparecen aquí solas."}
        </p>
        <Button asChild variant="outline" size="sm">
          <a href={KAIROS_URL} target="_blank" rel="noopener noreferrer">
            Abrir Kairos
            <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
          </a>
        </Button>
      </div>
    );
  }
  return (
    <ul className="flex max-h-[50vh] flex-col divide-y divide-black/[0.05] overflow-y-auto rounded-2xl border border-black/[0.08]">
      {kairos.subjects.map((subject) => {
        const notes = subject.note_ids.length;
        return (
          <li key={subject.id} className="flex items-center gap-3 p-3.5">
            <span
              aria-hidden
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ background: subject.color ?? "#A78BFA" }}
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold text-ink">{subject.name}</span>
              <span className="block truncate text-[13px] text-ink-secondary">
                {[`${notes} ${notes === 1 ? "apunte" : "apuntes"}`, subject.term]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            {subject.added || added.includes(subject.id) ? (
              <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-emerald-700">
                <Check className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                En Spark
              </span>
            ) : (
              <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void add(subject)}>
                {busy === subject.id ? "Agregando…" : "Agregar"}
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
