"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import type { ProfileDraft } from "@/lib/spark/user-context";
import { errorMessage, sendJson } from "@/lib/utils/request";

import { ChoiceChips } from "@/components/setup/ChoiceChips";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import type { LearningStyle } from "@/modules/spark/types";

const STYLES: { value: LearningStyle; label: string }[] = [
  { value: "visual", label: "Con esquemas" },
  { value: "auditory", label: "Conversando" },
  { value: "reading_writing", label: "Con texto" },
  { value: "kinesthetic", label: "Con ejercicios" },
];

/** Lo que Nova sabe de la persona. */
export function ProfileForm({ initial }: { initial: ProfileDraft }) {
  const router = useRouter();
  const id = useId();
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const save = async () => {
    setBusy(true);
    try {
      // Rol y metas ya vienen dentro de los otros dos campos.
      await sendJson("PUT", "/api/user-context", { ...draft, user_role: null, personal_goals: [] });
      setSaved(draft);
      toast.success("Guardado. Nova ya lo tiene en cuenta.");
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="flex flex-col gap-6 rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-soft md:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-career`}>Qué estudias o en qué trabajas</Label>
        <Input
          id={`${id}-career`}
          maxLength={160}
          placeholder="Tercer año de Enfermería"
          value={draft.career}
          onChange={(e) => setDraft({ ...draft, career: e.target.value })}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label asChild>
          <p>Cómo prefieres que te expliquen</p>
        </Label>
        <ChoiceChips
          label="Cómo prefieres que te expliquen"
          options={STYLES}
          value={draft.learning_style ?? undefined}
          optional
          onChange={(value) => setDraft({ ...draft, learning_style: value ?? null })}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-notes`}>Algo más que Nova deba saber</Label>
        <Textarea
          id={`${id}-notes`}
          rows={3}
          maxLength={2000}
          placeholder="Me cuesta la estadística y quiero llegar tranquilo al examen final."
          value={draft.custom_context}
          onChange={(e) => setDraft({ ...draft, custom_context: e.target.value })}
        />
      </div>
      <Button type="submit" variant="spark" className="self-start" disabled={!dirty || busy}>
        {busy ? "Guardando…" : "Guardar cambios"}
      </Button>
    </form>
  );
}
