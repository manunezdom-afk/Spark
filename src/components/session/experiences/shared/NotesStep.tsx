"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils/cn";
import { hexToRgba } from "@/lib/utils/color";
import { errorMessage, sendJson } from "@/lib/utils/request";
import { ofTopic } from "@/lib/utils/text";
import { useDraft } from "@/lib/utils/use-draft";

import { NotesFileButton } from "@/components/notes/NotesFileButton";
import { NotesFileCard } from "@/components/notes/NotesFileCard";
import { useNotesFile } from "@/components/notes/useNotesFile";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { getEngineTheme } from "@/modules/spark/engines/themes";
import { MAX_NOTES } from "@/modules/spark/material";
import type { LearningEngine, SparkTopic } from "@/modules/spark/types";

import { ChallengeCard } from "./ChallengeCard";
import { StepHeading } from "./StepHeading";

/** El tema no tiene apuntes suficientes: se traen aquí mismo, sin salir de la sesión. */
export function NotesStep({
  engine,
  topic,
  label,
  cta,
  tooShort,
  isEnough,
}: {
  engine: LearningEngine;
  topic: SparkTopic;
  label: string;
  cta: string;
  /** Qué decir si con estos apuntes no alcanza. */
  tooShort: string;
  isEnough: (notes: string) => boolean;
}) {
  const theme = getEngineTheme(engine);
  const router = useRouter();
  const [notes, setNotes] = useDraft(`${topic.id}:apuntes`);
  const upload = useNotesFile();
  const [saving, setSaving] = useState(false);
  const [loading, startLoading] = useTransition();
  const busy = saving || loading;
  const added = [notes.trim(), upload.file?.text].filter(Boolean).join("\n\n");

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!isEnough(`${topic.summary ?? ""}\n${added}`)) {
      toast.error(tooShort);
      return;
    }
    setSaving(true);
    try {
      await sendJson("PATCH", `/api/topics/${topic.id}`, { add_notes: added });
      setNotes("");
      window.scrollTo({ top: 0 });
      // Al volver a cargar llegan las ideas de los apuntes nuevos.
      startLoading(() => router.refresh());
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ChallengeCard engine={engine} label={label}>
      <StepHeading title={`Trae tus apuntes ${ofTopic(topic.title)}`}>
        Pégalos o sube un archivo. Quedan guardados en el tema y sirven para todos los métodos.
      </StepHeading>
      <form {...upload.dropZone} onSubmit={(e) => void save(e)}>
        <Textarea
          value={notes}
          rows={9}
          maxLength={MAX_NOTES}
          disabled={busy}
          aria-label={`Tus apuntes ${ofTopic(topic.title)}`}
          placeholder="Pega aquí el texto"
          onChange={(e) => setNotes(e.target.value)}
          className={cn(
            "mt-5 max-h-[55vh] overflow-y-auto text-[16px]",
            upload.file ? "min-h-[88px]" : "min-h-[220px]",
          )}
          style={{ borderColor: hexToRgba(theme.accent, upload.dropping ? 0.8 : 0.24) }}
        />
        <NotesFileCard notes={upload} disabled={busy} className="mt-3" />
        <div className="mt-5 flex flex-wrap justify-between gap-3">
          {upload.file ? <span /> : <NotesFileButton notes={upload} disabled={busy} className="h-12" />}
          <Button
            type="submit"
            size="lg"
            disabled={busy || upload.reading || !added}
            className="w-full text-white sm:w-auto"
            style={{ background: theme.coachGradient }}
          >
            {busy ? "Guardando…" : cta}
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Button>
        </div>
      </form>
    </ChallengeCard>
  );
}
