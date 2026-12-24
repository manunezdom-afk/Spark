"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { parseCards, type CardText } from "@/lib/spark/cards";
import { errorMessage, postJson } from "@/lib/utils/request";

import { Button, type ButtonProps } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Segments } from "@/components/ui/segments";
import { Textarea } from "@/components/ui/textarea";

import { CardFields, EMPTY_CARD, isComplete } from "./CardFields";

const MODES = [
  { value: "one", label: "Una por una" },
  { value: "list", label: "Pegar una lista" },
] as const;

const cardCount = (n: number) => `${n} ${n === 1 ? "tarjeta" : "tarjetas"}`;

/**
 * Agrega tarjetas escritas por la persona: una tras otra sin cerrar la ventana,
 * o una lista entera pegada desde Quizlet, Anki o una planilla.
 */
export function AddCardsButton({
  topicId,
  topics = [],
  label = "Agregar",
  ...button
}: {
  /** El tema al que van. Sin él, se elige entre `topics`. */
  topicId?: string | null;
  topics?: { id: string; title: string }[];
  label?: string;
} & Pick<ButtonProps, "variant" | "size" | "className">) {
  const router = useRouter();
  const front = useRef<HTMLTextAreaElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<(typeof MODES)[number]["value"]>("one");
  const [chosen, setChosen] = useState(topics[0]?.id ?? "");
  const [card, setCard] = useState(EMPTY_CARD);
  const [list, setList] = useState("");
  const [added, setAdded] = useState(0);
  const found = parseCards(list);

  const save = async (cards: CardText[]) => {
    setBusy(true);
    try {
      const { created } = await postJson<{ created: number }>("/api/flashcards", {
        topic_id: topicId === undefined ? chosen || null : topicId,
        cards,
      });
      setAdded((n) => n + created);
      if (!created) toast(cards.length === 1 ? "Ya tenías esa tarjeta." : "Ya tenías todas esas tarjetas.");
      if (mode === "list") {
        if (created) toast.success(`${cardCount(created)} ${created === 1 ? "lista" : "listas"} para repasar`);
        setList("");
        close();
      } else {
        setCard(EMPTY_CARD);
        front.current?.focus();
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    setOpen(false);
    setAdded(0);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && (next ? setOpen(true) : close())}>
      <DialogTrigger asChild>
        <Button variant="outline" {...button}>
          <Plus className="h-4 w-4" strokeWidth={1.5} />
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Agregar tarjetas</DialogTitle>
          <DialogDescription>
            {added > 0 ? `${cardCount(added)} hasta ahora. Escribe otra o cierra.` : "Una pregunta y su respuesta."}
          </DialogDescription>
        </DialogHeader>
        <Segments options={MODES} value={mode} disabled={busy} onChange={setMode} />
        {topicId === undefined && topics.length > 0 && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="tarjetas-tema">Tema</Label>
            <select
              id="tarjetas-tema"
              value={chosen}
              disabled={busy}
              onChange={(e) => setChosen(e.target.value)}
              className="h-11 w-full appearance-none truncate rounded-xl border border-black/[0.08] bg-white px-4 text-[16px] text-ink focus-visible:border-spark/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-spark/15"
            >
              {topics.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.title}
                </option>
              ))}
              <option value="">Sin tema</option>
            </select>
          </div>
        )}
        {mode === "one" ? (
          <form
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (isComplete(card)) void save([card]);
            }}
          >
            <CardFields
              value={card}
              frontRef={front}
              onChange={setCard}
              onSubmit={() => !busy && void save([card])}
            />
            <Button type="submit" variant="spark" size="lg" disabled={busy || !isComplete(card)}>
              {busy ? "Guardando…" : added > 0 ? "Guardar otra" : "Guardar"}
            </Button>
          </form>
        ) : (
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (found.length) void save(found);
            }}
          >
            <Textarea
              aria-label="Lista de tarjetas"
              value={list}
              rows={8}
              maxLength={60_000}
              autoFocus
              disabled={busy}
              placeholder={"Una por línea:\nMitosis ; División en dos células iguales\nMeiosis ; Forma los gametos"}
              onChange={(e) => setList(e.target.value)}
            />
            {found.length > 0 ? (
              <div className="rounded-2xl bg-surface-sunken p-4 text-[14px]">
                <p className="font-semibold text-ink">Así quedaría la primera</p>
                <p className="mt-1.5 line-clamp-2 text-ink">{found[0].front}</p>
                <p className="line-clamp-2 text-ink-secondary">{found[0].back}</p>
              </div>
            ) : (
              <p className="text-[14px] leading-relaxed text-ink-secondary">
                {list.trim()
                  ? "No encuentro qué separa la pregunta de la respuesta. Prueba con un punto y coma entre las dos."
                  : "También sirve lo que copies de Quizlet, Anki o una planilla."}
              </p>
            )}
            <Button type="submit" variant="spark" size="lg" disabled={busy || !found.length}>
              {busy ? "Guardando…" : found.length ? `Agregar ${cardCount(found.length)}` : "Agregar"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
