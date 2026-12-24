import type { Deadline } from "@/lib/spark/user-context";
import { daysUntil } from "@/lib/time/days";
import { plainText } from "@/lib/utils/text";

import type { SparkTopic } from "@/modules/spark/types";

const wordSet = (list: string) => new Set(list.split(" "));

/**
 * Focus no marca qué evento es una prueba: se reconoce por el título. Ante la
 * duda, no: es peor inventar una prueba que dejar que la persona la anote.
 */
const EXAM_WORDS = wordSet(
  "examen examenes prueba pruebas certamen certamenes control controles solemne solemnes parcial parciales quiz paes interrogacion disertacion entrega entregas",
);

/** Estudiar para la prueba no es la prueba, y un examen de sangre tampoco. */
const NOT_EXAM_WORDS = wordSet(
  "estudiar estudio repasar repaso preparar practicar ensayar ensayo revisar corregir inscribir medico medica doctor doctora dentista dental sangre orina vista salud nino embarazo vestido manejo sonido covid paquete pedido auto llaves calidad vuelo",
);

/** Palabras de una prueba que no dicen de qué trata. */
const GENERIC_WORDS = wordSet("final para sobre unidad informe trabajo primer primera segundo segunda");

export interface FocusEvent {
  title: string;
  start_time: string;
}

export function isExamTitle(title: string): boolean {
  const words = plainText(title).split(" ");
  return words.some((w) => EXAM_WORDS.has(w)) && !words.some((w) => NOT_EXAM_WORDS.has(w));
}

/** La próxima prueba o entrega entre los eventos de Focus, que vienen en orden. */
export function nextFocusExam(events: FocusEvent[], now: Date, timeZone?: string): Deadline | null {
  const exam = events.find((e) => isExamTitle(e.title));
  if (!exam) return null;
  return {
    days: daysUntil(new Date(exam.start_time), now, timeZone),
    name: exam.title.trim().slice(0, 80),
  };
}

function subjectWords(text: string): string[] {
  return plainText(text)
    .split(" ")
    .filter((w) => w.length > 3 && !EXAM_WORDS.has(w) && !GENERIC_WORDS.has(w));
}

/**
 * ¿La prueba es de alguno de estos temas? Si su nombre no dice de qué trata
 * («Certamen 2»), se asume que sí.
 */
export function isExamAbout(
  examName: string | null,
  topics: Pick<SparkTopic, "title" | "category">[],
): boolean {
  return !subjectWords(examName ?? "").length || examTopics(examName, topics).length > 0;
}

/** Los temas que entran en una prueba, según su nombre: «Examen de Historia». */
export function examTopics<T extends Pick<SparkTopic, "title" | "category">>(
  examName: string | null,
  topics: T[],
): T[] {
  const subject = new Set(subjectWords(examName ?? ""));
  return topics.filter((t) =>
    subjectWords(`${t.title} ${t.category ?? ""}`).some((w) => subject.has(w)),
  );
}
