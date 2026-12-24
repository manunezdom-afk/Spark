import type { KairosBlock } from './kairos-bridge';

/** Kairos guarda la fuente elegida dentro del texto: {f:Georgia}…{/f}. */
const FONT_MARKS = /\{f:[^{}]*\}|\{\/f\}/g;

function clean(text: string | undefined): string {
  return (text ?? '').replace(FONT_MARKS, '').trim();
}

function labelled(label: string, name: string, body: string): string {
  if (!name && !body) return '';
  const head = `**${[label, name].filter(Boolean).join(' — ')}**`;
  return body ? `${head}: ${body}` : head;
}

/** El contenido de estudio de un bloque. Vacío si no tiene (fechas, tareas, divisores). */
export function blockText(block: KairosBlock): string {
  const body = clean(block.body ?? block.content);
  const items = (block.items ?? []).map(clean).filter(Boolean);
  switch (block.type) {
    case 'titulo_1':
    case 'titulo_2':
    case 'titulo_3': {
      const text = clean(block.text);
      return text && `#### ${text}`;
    }
    case 'texto':
      return body;
    case 'cita':
      return body && `> ${body}`;
    case 'lista':
      return items.map((item) => `- ${item}`).join('\n');
    case 'lista_numerada':
      return items.map((item, i) => `${i + 1}. ${item}`).join('\n');
    case 'concepto':
      return labelled('Concepto', clean(block.title), body);
    case 'definicion':
      return labelled('Definición', clean(block.term ?? block.title), clean(block.definition) || body);
    case 'ejemplo':
      return labelled('Ejemplo', clean(block.title), body);
    case 'formula':
      return labelled('Fórmula', clean(block.caption ?? block.title), clean(block.expression));
    case 'importante':
      return body && labelled('Importante', '', body);
    case 'resumen':
      return body && labelled('Resumen', '', body);
    case 'pregunta':
      return withAnswer('Pregunta', clean(block.prompt), clean(block.expectedAnswer));
    case 'duda':
      return withAnswer(
        block.resolved || clean(block.answer) ? 'Duda resuelta' : 'Duda sin resolver',
        clean(block.question),
        clean(block.answer),
      );
    default:
      return '';
  }
}

function withAnswer(label: string, question: string, answer: string): string {
  if (!question) return '';
  return `**${label}**: ${question}${answer ? `\n**Respuesta**: ${answer}` : ''}`;
}

/** La tarjeta de repaso que ya está escrita en un bloque, si la hay. */
export function blockCard(block: KairosBlock): { front: string; back: string } | null {
  const card = (front: string, back: string) => (front && back ? { front, back } : null);
  const named = (prefix: string, name: string, back: string) =>
    card(name && `${prefix}: ${name}`, back);
  switch (block.type) {
    case 'pregunta':
      return card(clean(block.prompt), clean(block.expectedAnswer));
    case 'duda':
      return card(clean(block.question), clean(block.answer));
    case 'definicion':
      return named('Define', clean(block.term ?? block.title), clean(block.definition ?? block.body));
    case 'concepto':
      return named('Explica', clean(block.title), clean(block.body));
    case 'formula':
      return named('Escribe la fórmula', clean(block.caption), clean(block.expression));
    default:
      return null;
  }
}
