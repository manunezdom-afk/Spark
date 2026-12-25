// «De memoria»: escribir lo que se recuerda y compararlo con los apuntes. Todo
// se resuelve aquí, sin IA: sirve también cuando Nova no está disponible.

import { STOPWORDS } from "@/lib/spark/error-matching";
import { ofTopic, plainText } from "@/lib/utils/text";

import type { CardText } from "@/lib/spark/cards";

/** Con menos ideas que esto no hay contra qué comparar. */
export const MIN_IDEAS = 3;
/** Las que se comparan de una vez: más cansa y se deja de leer. */
export const MAX_IDEAS = 12;
/** Una idea más larga que esto es un párrafo. */
export const MAX_IDEA_CHARS = 320;

/** Una idea de los apuntes, y si salió o no. */
export interface Idea {
  text: string;
  remembered: boolean;
}

/** Lee las ideas que manda la pantalla. Null si no sirven. */
export function readIdeas(value: unknown): Idea[] | null {
  if (!Array.isArray(value) || !value.length || value.length > MAX_IDEAS) return null;
  const ideas = value.map((item: Partial<Idea> | null) => ({
    text: typeof item?.text === "string" ? item.text.trim() : "",
    remembered: item?.remembered === true,
  }));
  return ideas.every((i) => i.text && i.text.length <= MAX_IDEA_CHARS) ? ideas : null;
}

// ── Las ideas de unos apuntes ────────────────────────────────

const HEADING = /^\s*#{1,6}\s/;
/** Viñetas, números y citas con los que empieza una línea. */
const MARKS = /^\s*(?:[-*•·–—>]|\(?\d{1,2}[.)]|\(?[a-h]\))\s+/i;
/** Rótulos que no dicen nada del tema: los de Kairos y «Nota:», «Ojo:»… */
const LABELS =
  /^(?:concepto|definición|ejemplo|ej|fórmula|importante|resumen|pregunta|respuesta|duda(?: sin)? (?:resuelta|resolver)|nota|ojo|dato|contexto|introducción|conclusión|recuerda|idea (?:clave|principal))(?: \(IA\))?\.?(?: —|:)\s*/i;

function tidyLine(line: string): string {
  if (HEADING.test(line)) return "";
  let text = line.trim();
  while (MARKS.test(text)) text = text.replace(MARKS, "");
  const plain = text.replace(/\*\*|__|`/g, "").trim();
  const rest = plain.replace(LABELS, "").trim();
  return rest && rest !== plain ? upperFirst(rest) : plain;
}

const ENDS = /[.!?…]["»”)]?$/;
/** «Dr.», «a. C.» o «p. ej.» llevan punto y no terminan la oración. */
const ABBREVIATION = /(?:^|[\s(])(?:[a-záéíóúñ]|dra?|sra?|ej|pp?|págs?|vs|aprox|núm|fig|cap|vol)\.$/i;

function sentences(line: string): string[] {
  const found: string[] = [];
  for (const piece of line.split(/\s+(?=[¿¡"«“(]?[A-ZÁÉÍÓÚÑ])/)) {
    const previous = found.at(-1);
    if (previous === undefined || (ENDS.test(previous) && !ABBREVIATION.test(previous))) found.push(piece);
    else found[found.length - 1] = `${previous} ${piece}`;
  }
  return found.flatMap((s) => (s.length > MAX_IDEA_CHARS ? s.split(/;\s+/) : [s]));
}

/** Una duda o un título no son ideas que se puedan recordar. */
function isIdea(text: string): boolean {
  return text.length >= 12 && !/[:?]$/.test(text) && words(text).length >= 2;
}

/**
 * Las ideas de unos apuntes, en su orden. Si hay muchas, la que más dice de
 * cada parte: así la comparación cubre el tema entero y no solo el comienzo.
 */
export function splitIdeas(notes: string, max = MAX_IDEAS): string[] {
  const seen = new Set<string>();
  const ideas = notes
    .split(/\r?\n/)
    .map(tidyLine)
    .flatMap(sentences)
    .map((s) => s.trim())
    .filter((s) => {
      const key = plainText(s);
      if (!isIdea(s) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((s) => (s.length > MAX_IDEA_CHARS ? `${s.slice(0, MAX_IDEA_CHARS - 1).trimEnd()}…` : s));
  if (ideas.length <= max) return ideas;

  const times = countWords(ideas.map(words));
  const weight = (idea: string) => {
    const own = words(idea);
    const common = own.reduce((sum, w) => sum + (times.get(w) ?? 0), 0) / Math.sqrt(own.length);
    return common * (isDefinition(idea) || /\d{2}/.test(idea) ? 1.5 : 1);
  };
  return Array.from({ length: max }, (_, part) => {
    const from = Math.floor((part * ideas.length) / max);
    const to = Math.floor(((part + 1) * ideas.length) / max);
    return ideas.slice(from, to).reduce((best, idea) => (weight(idea) > weight(best) ? idea : best));
  });
}

// ── Qué salió y qué no ───────────────────────────────────────

const COMMON = new Set(
  "ademas algun alguna algunos algunas ante antes asi aunque bien cada casi cual cuales cuando cuanto despues dos durante entonces era eran estan fue fueron hace hacen hacia hasta hacer mayor menos menor mientras mismo mucho muchos muy otra otras otro otros parte poco puede pueden primero que quien segun ser siempre sino solo tambien tan tanto tiene tienen tener tipo toda todas todo todos tres uno usa usan varios vez".split(" "),
);

const hasDigit = (word: string) => /\d/.test(word);

/** Sin la terminación: «células» y «celular», o «fase» y «fases», son la misma. */
const stem = (word: string) =>
  hasDigit(word) ? word : word.replace(word.length > 4 ? /e?s$/ : /$^/, "").slice(0, 6).replace(/[aeo]$/, "");

/** Las palabras con peso de un texto, sin repetir. */
export function words(text: string): string[] {
  const own = plainText(text)
    .split(" ")
    .filter((w) => (w.length > 2 || hasDigit(w)) && !STOPWORDS.has(w) && !COMMON.has(w))
    .map(stem);
  return [...new Set(own)];
}

/** En cuántas listas aparece cada palabra. */
export function countWords(lists: string[][]): Map<string, number> {
  const times = new Map<string, number>();
  for (const list of lists) for (const word of list) times.set(word, (times.get(word) ?? 0) + 1);
  return times;
}

/** Nombres propios y fechas: quien los escribe casi siempre se acordó de la idea. */
function anchors(text: string): Set<string> {
  const found = [...text.matchAll(/[\p{L}\p{N}]+/gu)].filter(
    ({ 0: word, index }) => /^\d{3,}$/.test(word) || (index > 0 && /^\p{Lu}/u.test(word)),
  );
  return new Set(found.flatMap(({ 0: word }) => words(word)));
}

const ANCHOR_WEIGHT = 2.5;
/** Qué parte de una idea basta para darla por dicha: nadie la escribe entera. */
const ENOUGH = 0.27;
const CLEARLY = 0.5;

/**
 * Marca qué ideas aparecen en lo que la persona escribió. Pesa más lo que solo
 * está en una idea que lo que se repite en todas, y el nombre del tema no
 * cuenta. Es una propuesta: la persona la corrige.
 */
export function compareIdeas(text: string, ideas: string[], topicTitle: string): Idea[] {
  const said = new Set(words(text));
  const title = new Set(words(topicTitle));
  const own = ideas.map((idea) => {
    const all = words(idea);
    const distinct = all.filter((w) => !title.has(w));
    return distinct.length ? distinct : all;
  });
  const times = countWords(own);

  return ideas.map((idea, i) => {
    const strong = anchors(idea);
    const weigh = (list: string[]) =>
      list.reduce((sum, w) => sum + (strong.has(w) ? ANCHOR_WEIGHT : 1) / (times.get(w) ?? 1), 0);
    const only = (w: string) => times.get(w) === 1;
    const hits = own[i].filter((w) => said.has(w));
    const share = weigh(hits) / weigh(own[i]);
    // Algo que solo dice esta idea tiene que estar: lo demás pudo ser de otra.
    const remembered = own[i].some(only)
      ? hits.some(only) && (share >= CLEARLY || (hits.length > 1 && share >= ENOUGH))
      : share >= 0.8;
    return { text: idea, remembered };
  });
}

const isTitle = (term: string, topicTitle: string) => {
  const title = words(topicTitle);
  return words(term).every((w) => title.includes(w));
};

/** De qué trata algo que todavía falta; null si ya no queda. */
export function recallHint(ideas: Idea[], topicTitle: string, given: string[]): string | null {
  for (const idea of ideas) {
    if (idea.remembered) continue;
    const term = definedTerm(idea.text)?.term;
    const key = !term
      ? keyWord(idea.text, topicTitle)
      : isTitle(term, topicTitle)
        ? "su definición"
        : term;
    if (key && !given.includes(key)) return key;
  }
  return null;
}

// ── Lo que faltó, en tarjetas ────────────────────────────────

/** «Metafase: los cromosomas…» o «La metafase es la etapa…». */
interface Definition {
  term: string;
  question: string;
  answer: string;
}

const LABELLED = /^([^:=—–]{2,60}?)\s*(?::| = | — | – | - )\s*(\S.{7,})$/;
const DEFINES =
  /^((?:(?:el|la|los|las)\s+)?[^,.:;()]{3,60}?)\s+(es|son|fue|fueron|significa)\s+(\S.{9,})$/i;
/** Comienzos que no nombran nada: «Esto es…», «Una de las causas es…». */
const VAGUE = /^(?:(?:el|la|los|las)\s+)?(?:lo|esto|eso|ese|esa|este|esta|estos|estas|otro|otra|su|sus|una?|uno|no|si|cuando|también|además|aquí|así|cada|todo|toda|en|por|para|con|hay|se|que|y)\b/i;

const upperFirst = (text: string) => text[0].toUpperCase() + text.slice(1);
const lowerFirst = (text: string) =>
  // «ADN» o «Chile» se quedan como están; «La metafase» pasa a «la metafase».
  /^(?:El|La|Los|Las)\s/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;

/** «Ventajas: …», «Fase 1: …» o «La última etapa es…» no nombran lo que definen. */
const DULL = new Set(
  "anterior anteriores aspecto aspectos basico basica capitulo caracteristica caracteristicas caso casos causa causas clase clasificacion clave cosa cosas consecuencia consecuencias cuarta cuarto desventaja desventajas diferencia diferencias diferente diferentes distinta distintas distinto distintos efecto efectos ejemplo ejemplos elemento elementos etapa etapas factor factores fase fases final finales forma formas funcion funciones general generales gran grande grandes idea ideas importancia importante importantes manera maneras momento nivel niveles nueva nuevas nuevo nuevos objetivo objetivos parte partes paso pasos persona personas primer primera primeras primeros principal principales problema problemas proceso procesos propiedad propiedades punto puntos quinta quinto razon razones relacion requisito requisitos resultado resultados segunda segundas segundo segundos siguiente siguientes tema temas tercer tercera tercero tipos total ultima ultimas ultimo ultimos unidad ventaja ventajas".split(" "),
);

const isDull = (word: string) => DULL.has(word) || STOPWORDS.has(word) || COMMON.has(word);

export function definedTerm(idea: string): Definition | null {
  const definition = readDefinition(idea);
  const named = definition && plainText(definition.term).split(" ").some((w) => !isDull(w) && !/^\d+$/.test(w));
  return named ? definition : null;
}

function readDefinition(idea: string): Definition | null {
  const labelled = LABELLED.exec(idea);
  if (labelled && labelled[1].split(/\s+/).length <= 6) {
    const [, term, answer] = labelled;
    return { term, question: `¿Qué recuerdas de «${term}»?`, answer: upperFirst(answer) };
  }
  const defines = DEFINES.exec(idea);
  if (defines && !VAGUE.test(defines[1]) && defines[1].split(/\s+/).length <= 7) {
    const [, subject, verb, rest] = defines;
    return {
      term: subject.replace(/^(?:el|la|los|las)\s+/i, ""),
      question: `¿Qué ${verb.toLowerCase()} ${lowerFirst(subject)}?`,
      answer: upperFirst(rest),
    };
  }
  return null;
}

const isDefinition = (idea: string) => definedTerm(idea) !== null;

/** Lo que viene detrás casi siempre es un sustantivo: lo que conviene preguntar. */
const DETERMINERS = new Set("el la los las un una unos unas del al su sus de".split(" "));
/** Un nombre de varias palabras va entero («Director Supremo», «Carlos V») y un decimal también. */
const TOKENS = /\p{Lu}\p{L}*(?: \p{Lu}\p{L}*)+|\d+(?:[.,]\d+)+|[\p{L}\p{N}]+/gu;
const NUMBER = /^\d[\d.,]*$/;
const ACRONYM = /^\p{Lu}[\p{Lu}\d]+$/u;

/** Cuánto vale la pena preguntar por una palabra; 0 si no dice nada. */
function askWeight(word: string, before: string): number {
  if (NUMBER.test(word)) return /\d{3}/.test(word) ? 24 : word.length > 1 ? 15 : 0;
  if (ACRONYM.test(word)) return 14;
  const plain = plainText(word);
  if (word.length < 4 || isDull(plain) || /mente$/.test(plain)) return 0;
  const name = /^\p{Lu}/u.test(word) ? 6 : 0;
  const noun = DETERMINERS.has(before) ? 4 : 0;
  // «dividirse», «hacerlo»: el verbo no es lo que hay que recordar.
  const verb = !name && /(?:ar|er|ir)(?:se|l[aeo]s?)$/.test(plain) ? 6 : 0;
  return Math.max(0, Math.min(word.length, 14) + name + noun - verb);
}

/**
 * Lo que más dice de una idea: una fecha, un nombre propio o el concepto más
 * largo. No cuentan el nombre del tema ni lo que ya se usó (`known`).
 */
export function keyWord(idea: string, topicTitle: string, known: string[] = []): string | null {
  const given = new Set(words([topicTitle, ...known].join(" ")));
  let best: string | null = null;
  let bestWeight = 0;
  let before = "";
  for (const { 0: token, index } of idea.matchAll(TOKENS)) {
    // La primera palabra va en mayúscula aunque no sea un nombre: no cuenta.
    const word = index ? token : token.split(" ").slice(1).join(" ");
    const own = words(word);
    if (word && !(own.length && own.every((w) => given.has(w)))) {
      const weight = askWeight(word, before);
      if (weight > bestWeight) {
        best = word;
        bestWeight = weight;
      }
    }
    before = token.toLowerCase();
  }
  return best;
}

/** Una idea que no salió, convertida en tarjeta: se pregunta por lo que falta. */
export function ideaCard(idea: string, topicTitle: string): CardText {
  const defined = definedTerm(idea);
  if (defined) return { front: defined.question, back: defined.answer };
  const key = keyWord(idea, topicTitle);
  if (!key) return { front: `¿Qué recuerdas ${ofTopic(topicTitle)}?`, back: idea };
  // Si se repite, se tapa en todas partes: la respuesta no puede quedar a la vista.
  const whole = new RegExp(`(^|[^\\p{L}\\p{N}])${key}(?![\\p{L}\\p{N}])`, "gu");
  const blank = idea.replace(whole, "$1_____");
  return { front: `Completa: ${blank}`, back: key };
}

// ── Resultado ────────────────────────────────────────────────

export const recallScore = (ideas: Idea[]): number =>
  ideas.length ? Math.round((ideas.filter((i) => i.remembered).length / ideas.length) * 100) : 0;

export function recallFeedback(ideas: Idea[]): string {
  const total = ideas.length;
  const count = ideas.filter((i) => i.remembered).length;
  if (count === total) {
    return `Recordaste las ${total} ideas sin mirar. Vuelve a intentarlo cuando le toque repaso: si salen igual, ya son tuyas.`;
  }
  const missing = total - count;
  const cards =
    missing === 1 ? "La que faltó ya es una tarjeta" : `Las ${missing} que faltaron ya son tarjetas`;
  return count === 0
    ? `Hoy no salió ninguna de las ${total} ideas, y es normal al empezar. ${cards}: repásalas y vuelve a escribir.`
    : `Recordaste ${count} de ${total} ideas. ${cards}: repásalas hoy y vuelve a escribir en un par de días.`;
}
