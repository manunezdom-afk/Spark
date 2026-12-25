"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lightbulb, PartyPopper, Pencil } from "lucide-react";
import { toast } from "sonner";

import { isDue } from "@/lib/spark/cards";
import { cn } from "@/lib/utils/cn";
import { errorMessage, postJson } from "@/lib/utils/request";

import { EmptyState } from "@/components/layout/EmptyState";
import { Button } from "@/components/ui/button";

import type { SparkFlashcard } from "@/modules/spark/types";

import { EditCardDialog, toastRemoved } from "./EditCardDialog";
import { isFailed, PRACTICE_RATINGS, RATINGS, reschedule, returnLabel, type Rating } from "./ratings";

/**
 * Una cara de la tarjeta. La que no toca se esconde cuando el giro va por la
 * mitad: si solo quedara de espaldas, donde el 3D falla se leería en espejo.
 */
const FACE =
  "flex min-h-[300px] flex-col rounded-[28px] bg-white p-6 shadow-lift transition-[visibility] delay-100 duration-0 [backface-visibility:hidden] motion-reduce:transition-none md:min-h-[340px] md:p-9";

/**
 * Repaso de tarjetas: piensas la respuesta, la ves y dices cómo te fue. Se
 * guarda en segundo plano; si falla, la tarjeta vuelve a la fila.
 *
 * Al practicar (`dueUntil`), acertar una que aún no tocaba no cambia su fecha:
 * solo las falladas vuelven antes.
 */
export function FlashcardReview({
  cards,
  remaining,
  topicTitles,
  dueUntil,
  back = "/dashboard",
}: {
  cards: SparkFlashcard[];
  /** Las que también tocan hoy pero no entraron en esta tanda. */
  remaining: number;
  topicTitles: Record<string, string>;
  /** Es una práctica: hasta cuándo es «hoy», para saber cuáles sí tocaban. */
  dueUntil?: string;
  /** A dónde ir al terminar. */
  back?: string;
}) {
  const router = useRouter();
  const [queue, setQueue] = useState(cards);
  const [revealed, setRevealed] = useState(false);
  const [hint, setHint] = useState(false);
  const [editing, setEditing] = useState(false);
  /** Las que no salieron a la primera. */
  const [missed, setMissed] = useState<string[]>([]);
  const [total, setTotal] = useState(cards.length);
  const card = queue[0];
  const done = total - queue.length;
  const practice = dueUntil !== undefined;
  const keepsDate = (c: SparkFlashcard) =>
    practice && (missed.includes(c.id) || !isDue(c, new Date(dueUntil)));
  const ratings: readonly Rating[] = practice ? PRACTICE_RATINGS : RATINGS;

  const next = () => {
    setRevealed(false);
    setHint(false);
  };

  const rate = (rating: Rating) => {
    if (!card) return;
    const failed = isFailed(rating);
    const saves = failed ? !missed.includes(card.id) || !practice : !keepsDate(card);
    if (failed && !missed.includes(card.id)) setMissed([...missed, card.id]);
    setQueue((q) =>
      failed ? [...q.slice(1), { ...card, ...reschedule(card, rating) }] : q.slice(1),
    );
    next();
    if (!saves) return;
    postJson(`/api/flashcards/${card.id}/review`, { quality: rating.quality }).catch((err) => {
      toast.error(`No se guardó esa respuesta. ${errorMessage(err)}`);
      if (!failed) setQueue((q) => [...q, card]);
    });
  };

  // Espacio o Enter muestran la respuesta; 1 a 4 la califican.
  const keys = useRef<(e: KeyboardEvent) => void>(undefined);
  keys.current = (e) => {
    if (!card || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (document.querySelector("[role=dialog]")) return;
    if (!revealed && (e.key === " " || e.key === "Enter")) {
      e.preventDefault();
      setRevealed(true);
    } else if (revealed && ratings[Number(e.key) - 1]) {
      rate(ratings[Number(e.key) - 1]);
    }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keys.current?.(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!card) {
    if (!total) {
      return (
        <EmptyState
          Icon={PartyPopper}
          title="No queda ninguna"
          description="Borraste las tarjetas de esta tanda."
          action={
            <Button asChild variant="spark" size="lg">
              <Link href={back}>Volver</Link>
            </Button>
          }
        />
      );
    }
    const verb = practice ? "Practicaste" : "Repasaste";
    return (
      <EmptyState
        Icon={PartyPopper}
        title={total === 1 ? `${verb} tu tarjeta` : `${verb} ${total} tarjetas`}
        description={
          missed.length
            ? `Te salieron ${total - missed.length} a la primera. Las que costaron vuelven mañana.`
            : practice
              ? "Todas a la primera. Sus fechas de repaso siguen igual."
              : "Todas a la primera. Cada una volverá justo antes de que la olvides."
        }
        action={
          remaining > 0 ? (
            <Button variant="spark" size="lg" onClick={() => router.refresh()}>
              Seguir con {remaining === 1 ? "la que falta" : `las otras ${remaining}`}
            </Button>
          ) : (
            <Button asChild variant="spark" size="lg">
              <Link href={practice ? back : "/dashboard"}>
                Seguir
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
            </Button>
          )
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <div
          role="progressbar"
          aria-valuenow={done}
          aria-valuemax={total}
          aria-label="Tarjetas repasadas"
          className="h-2.5 flex-1 overflow-hidden rounded-full bg-black/[0.06]"
        >
          <div
            className="h-full rounded-full bg-gradient-spark transition-[width] duration-500"
            style={{ width: `${(done / total) * 100}%` }}
          />
        </div>
        <span className="text-[14px] font-semibold text-ink-secondary">
          {done} de {total}
        </span>
      </div>

      {/* Las dos caras ocupan la misma celda: la tarjeta crece con el texto. La
          entrada va por fuera: su animación taparía el giro. */}
      <div
        key={`${card.id}-${card.repetitions}-${queue.length}`}
        className="animate-scale-in [perspective:1600px]"
      >
        <div
          className={cn(
            "grid transition-transform duration-500 ease-out [transform-style:preserve-3d] motion-reduce:transition-none [&>*]:[grid-area:1/1]",
            revealed && "[transform:rotateY(180deg)]",
          )}
        >
          <div
            aria-hidden={revealed}
            className={cn(FACE, "border border-black/[0.06]", revealed && "invisible")}
          >
            <p className="truncate text-[14px] font-medium text-ink-secondary">
              {(card.topic_id && topicTitles[card.topic_id]) || "Tarjeta"}
            </p>
            <p className="my-auto py-6 text-center text-[22px] font-semibold leading-snug tracking-tight text-ink [text-wrap:balance] md:text-[26px]">
              {card.front}
            </p>
            {card.hint &&
              (hint ? (
                <p className="text-center text-[15px] text-ink-secondary">{card.hint}</p>
              ) : (
                <button
                  type="button"
                  onClick={() => setHint(true)}
                  className="mx-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[14px] font-medium text-ink-secondary hover:bg-black/[0.04] hover:text-ink"
                >
                  <Lightbulb className="h-4 w-4" strokeWidth={1.5} />
                  Dame una pista
                </button>
              ))}
          </div>
          <div
            aria-hidden={!revealed}
            className={cn(FACE, "border-2 border-spark/40 [transform:rotateY(180deg)]", !revealed && "invisible")}
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-[14px] font-medium leading-snug text-ink-secondary">{card.front}</p>
              <button
                type="button"
                aria-label="Editar tarjeta"
                onClick={() => setEditing(true)}
                className="-mr-2 -mt-2 grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-tertiary transition-colors hover:bg-black/[0.05] hover:text-ink"
              >
                <Pencil className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
            <p className="my-auto whitespace-pre-wrap py-6 text-center text-[19px] font-medium leading-relaxed text-ink [text-wrap:pretty] md:text-[22px]">
              {card.back}
            </p>
          </div>
        </div>
      </div>

      {revealed ? (
        <div>
          <p className="mb-3 text-center text-[15px] font-medium text-ink">¿Cómo te fue?</p>
          <div className={cn("grid grid-cols-2 gap-2.5", !practice && "md:grid-cols-4")}>
            {ratings.map((rating) => (
              <button
                key={rating.quality}
                type="button"
                onClick={() => rate(rating)}
                className={cn(
                  "flex min-h-[64px] flex-col items-center justify-center rounded-2xl border-2 px-3 py-2.5 transition-colors",
                  rating.classes,
                )}
              >
                <span className="text-[15px] font-semibold">{rating.label}</span>
                <span className="text-[13px] opacity-80">
                  {!isFailed(rating) && keepsDate(card) ? "sigue su fecha" : returnLabel(card, rating)}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <Button variant="spark" size="lg" className="w-full sm:w-auto" onClick={() => setRevealed(true)}>
            Ver respuesta
          </Button>
          <p className="text-[14px] text-ink-secondary">Respóndela en voz alta antes de mirar.</p>
        </div>
      )}

      {editing && (
        <EditCardDialog
          card={card}
          onClose={() => setEditing(false)}
          onSaved={(saved) => setQueue((q) => q.map((c) => (c.id === saved.id ? saved : c)))}
          onRemoved={(removed) => {
            setQueue((q) => q.filter((c) => c.id !== removed.id));
            setMissed((ids) => ids.filter((id) => id !== removed.id));
            setTotal((n) => n - 1);
            next();
            toastRemoved(removed, () => {
              setQueue((q) => [...q, removed]);
              setTotal((n) => n + 1);
            });
          }}
        />
      )}
    </div>
  );
}
