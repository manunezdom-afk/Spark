import { BookMarked, Layers, MessageCircleQuestion, Target } from "lucide-react";

const STEPS = [
  {
    Icon: BookMarked,
    title: "Trae lo que estudias",
    text: "Escribe un tema, pega tus apuntes o tráelos desde Kairos.",
  },
  {
    Icon: MessageCircleQuestion,
    title: "Responde, no releas",
    text: "Nova pregunta, discute o esconde errores. Tú piensas la respuesta.",
  },
  {
    Icon: Target,
    title: "Mira qué te falta",
    text: "Al terminar ves tu nota, tus errores y qué te conviene hacer después.",
  },
  {
    Icon: Layers,
    title: "Vuelve a tiempo",
    text: "Lo que más te costó regresa en tarjetas, justo antes de que lo olvides.",
  },
];

/** Spark en cuatro pasos: en la portada y en Cuenta. */
export function HowItWorks() {
  return (
    <ol className="grid gap-x-6 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
      {STEPS.map(({ Icon, title, text }, i) => (
        <li key={title} className="flex gap-4 lg:flex-col">
          <span className="relative inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-spark text-white">
            <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
            <span className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full border border-black/[0.06] bg-white text-[12px] font-semibold text-ink shadow-soft">
              {i + 1}
            </span>
          </span>
          <div>
            <h3 className="text-[16px] font-semibold tracking-tight text-ink">{title}</h3>
            <p className="mt-1 text-[14px] leading-relaxed text-ink-secondary">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
