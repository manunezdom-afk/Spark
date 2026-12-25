import type { LearningEngine } from '../types';

// Forma exacta del bloque JSON que cada método espera. La pantalla de cada
// método se dibuja con estos campos: si aquí cambia un nombre, hay que
// cambiarlo también en `types/index.ts` y en `types/payload-guards.ts`.

const fence = (json: string) => `\`\`\`json\n${json.trim()}\n\`\`\``;

export const PAYLOAD_FORMATS: Partial<Record<LearningEngine, string>> = {
  socratic: `
Todos tus turnos terminan con este bloque:

${fence(`
{
  "type": "socratic_layer",
  "layer": 1,
  "question": "La pregunta de esta capa, completa y sola",
  "prior_answer_grade": null,
  "prior_answer_note": null,
  "closing_summary": null,
  "gaps_detected": [],
  "is_hint": false
}
`)}

- Fuera del bloque, una o dos oraciones: en el primer turno, el contexto justo («Antes de dividirse, la célula copia todo su ADN.»); en los demás, tu reacción a lo que respondió («Bien visto: cada célula necesita su propia copia. Falta ver quién hace el reparto.»). Ahí no hay preguntas: la pregunta va solo en \`question\`.
- \`layer\`: 1 a 4. \`prior_answer_grade\`: entero 0–100 sobre la respuesta anterior (null en la capa 1 y en las pistas).
- \`prior_answer_note\`: una línea sobre qué tuvo o qué le faltó a la respuesta anterior.
- Pista: misma \`layer\` y misma \`question\` que tu turno anterior, con \`"is_hint": true\`.
- Cierre: \`"layer": 4\`, \`"question": "Cierre"\`, \`closing_summary\` con la regla en una línea y \`gaps_detected\` con 2 a 4 brechas cortas. Fuera del bloque, qué fue lo mejor de su razonamiento, sin repetir la regla.`,

  feynman: `
Todos tus turnos terminan con este bloque:

${fence(`
{
  "type": "feynman",
  "round": 1,
  "child_question": "Lo que pregunta el niño",
  "jargon_detected": [],
  "simplicity_score": null
}
`)}

- Fuera del bloque: lo que dice el niño antes de preguntar, en una o dos oraciones («¡Ah, es como cuando dos amigos prometen defenderse! Pero hay una parte que no entendí.»). Ahí no hay preguntas: la pregunta va solo en \`child_question\`.
- \`round\`: 1 a 4. \`simplicity_score\`: entero 0–100 sobre la explicación anterior (null en la ronda 1).
- \`jargon_detected\`: solo palabras que el usuario escribió y que un niño de 10 años no entendería.
- Cierre: \`"round": 4\` y \`"child_question": null\`. Fuera del bloque, solo lo que el niño entendió, en dos o tres oraciones sencillas.`,

  contrast: `
Solo tu primer turno lleva este bloque:

${fence(`
{
  "type": "contrast",
  "concept_a": "Primera idea (1 a 5 palabras)",
  "concept_b": "La otra idea (1 a 5 palabras)",
  "difference": "Lo que las separa siempre, en una oración",
  "cases": [
    {
      "text": "Un caso concreto, sin nombrar ninguna de las dos ideas",
      "answer": "a",
      "why": "El detalle del caso que lo decide, en una oración"
    }
  ]
}
`)}

- \`cases\` lleva exactamente 6 elementos, tres con \`"answer": "a"\` y tres con \`"answer": "b"\`, mezclados.
- Fuera del bloque, una o dos oraciones: por qué estas dos ideas se confunden. No adelantes la diferencia ni los casos, y no digas qué hay que hacer: ya lo dice la pantalla.
- En la corrección no incluyas ningún JSON.`,

  practice: `
Todos tus turnos terminan con este bloque:

${fence(`
{
  "type": "practice",
  "round": 1,
  "prior_grade": null,
  "prior_solution": [],
  "example": {
    "problem": "El enunciado del ejercicio que resuelves tú",
    "steps": [{ "step": "Lo que se hace", "why": "Por qué se hace, en pocas palabras" }],
    "answer": "El resultado"
  },
  "exercise": "El enunciado completo del ejercicio que tiene que resolver, con todos sus datos",
  "given_steps": ["Un paso que ya le das hecho"],
  "hint": "Una ayuda para cuando se trabe, sin decir el resultado"
}
`)}

- Fuera del bloque: en el primer turno, una oración sobre qué van a practicar; en los demás, la corrección del ejercicio anterior y nada sobre el que sigue. El enunciado va solo en \`exercise\`.
- \`round\`: 1 a 3 en los ejercicios, 4 en el cierre.
- \`prior_grade\`: entero 0–100 sobre la respuesta anterior (null en el primer turno). \`prior_solution\`: cómo se resolvía ese ejercicio, de 2 a 5 pasos cortos, con el resultado en el último (vacío en el primer turno).
- \`example\`: solo en el primer turno, con 3 a 5 pasos; después, null.
- \`given_steps\`: los pasos hechos del ejercicio nuevo. En el tercero, lista vacía.
- Cierre: \`"round": 4\`, y \`exercise\`, \`example\` y \`hint\` en null.`,

  oral: `
Todos tus turnos terminan con este bloque:

${fence(`
{
  "type": "oral",
  "number": 1,
  "prior_grade": null,
  "prior_expected": [],
  "question": "La pregunta de examen, completa y sola"
}
`)}

- Fuera del bloque: en el primer turno, una frase para empezar, sin decir qué vas a preguntar («Empezamos. Piensa unos segundos antes de responder.»); en los demás, la corrección de la respuesta anterior. La pregunta va solo en \`question\`.
- \`number\`: 1 a 4 en las preguntas, 5 en el cierre.
- \`prior_grade\`: entero 0–100 sobre la respuesta anterior (null en el primer turno). \`prior_expected\`: de 2 a 4 puntos cortos con lo que tenía que decir una respuesta completa, los haya dicho o no (vacío en el primer turno).
- Cierre: \`"number": 5\` y \`"question": null\`.`,

  debugger: `
Solo tu primer turno lleva este bloque:

${fence(`
{
  "type": "debugger",
  "errors": [
    {
      "id": 1,
      "position_hint": "la afirmación falsa, con las palabras que va a llevar el texto",
      "correct_version": "La misma idea, corregida",
      "explanation": "Por qué estaba mal, en una o dos oraciones"
    }
  ],
  "text_with_errors": "El texto completo, de 7 a 10 oraciones"
}
`)}

- \`errors\` va primero y lleva exactamente 3 elementos. \`position_hint\` es falso y \`correct_version\` lo desmiente: nunca dicen lo mismo.
- El texto contiene cada \`position_hint\` copiado palabra por palabra (5 a 12 palabras), en oraciones distintas.
- Fuera del bloque, una sola oración que diga de qué trata el texto. No digas qué hay que hacer, ya lo dice la pantalla, ni dónde están los errores. El texto que hay que revisar va únicamente en \`text_with_errors\`.
- En el veredicto no incluyas ningún JSON.`,

  // Ya no se ofrecen: es para terminar una sesión que quedó abierta.
  devils_advocate: `
Todos tus turnos terminan con este bloque:

${fence(`
{
  "type": "defend_volley",
  "round": 1,
  "attack_label": "Evidencia",
  "closing_question": "La pregunta concreta que debe responder",
  "solidity_score": 55,
  "prior_defense_note": "Una línea sobre qué resistió y qué cedió en su respuesta anterior",
  "verdict": null,
  "is_verdict": false
}
`)}

- Fuera del bloque: la objeción, en dos a cuatro oraciones (en la apertura, las dos posturas que le sugieres). La pregunta va solo en \`closing_question\`.
- \`round\`: 0 en la apertura, 1 y 2 en las objeciones, 3 en el veredicto.
- \`solidity_score\`: entero 0–100 sobre la respuesta anterior. En la ronda 0, null, igual que \`prior_defense_note\`.
- Veredicto: \`"round": 3\`, \`"attack_label": "Veredicto"\`, \`"closing_question": ""\`, \`"is_verdict": true\` y, en \`verdict\`, el balance del debate en una oración. El análisis va fuera del bloque.`,

  bridge_builder: `
Apertura y propuestas terminan con este bloque:

${fence(`
{
  "type": "bridge_proposal",
  "proposal_index": 1,
  "concept_a": "Concepto del primer tema (1 a 4 palabras)",
  "concept_b": "Concepto del otro tema (1 a 4 palabras)",
  "mechanism": "Por qué se conectan, en una línea",
  "prediction": "Qué deberíamos observar si la conexión es real",
  "prior_quality": null
}
`)}

- Fuera del bloque: cómo funciona la conexión, en dos a cuatro oraciones (en la apertura, solo la presentación). No preguntes si se sostiene: eso ya lo pregunta la pantalla.
- Apertura: \`"proposal_index": 0\` y los demás campos en null.
- \`prior_quality\` evalúa la conexión ANTERIOR tras el veredicto del usuario: "superficial", "sólida", "profunda" o "forzada". En la primera, null.

El cierre termina con este otro bloque, y con ningún otro:

${fence(`
{
  "type": "graph_node",
  "nodes": [{ "label": "Concepto", "category": "Título del tema al que pertenece" }],
  "edges": [{ "source": "Concepto", "target": "Otro concepto", "relationship": "cómo se conectan, en pocas palabras" }],
  "prior_quality": "sólida"
}
`)}

- \`source\` y \`target\` repiten exactamente un \`label\` de \`nodes\`. Incluye solo las conexiones que sobrevivieron.`,

  roleplay: `
Todos tus turnos terminan con este bloque:

${fence(`
{
  "type": "roleplay_scene",
  "act": 1,
  "available_data": ["Dato breve que ayuda a decidir", "Otro dato"],
  "prior_move_consequence": null,
  "decision_pressure": "La decisión que tiene que tomar ahora",
  "is_debrief": false
}
`)}

- Fuera del bloque: lo que dice el personaje, en dos a cuatro oraciones. Lo que hay que decidir va solo en \`decision_pressure\`.
- \`act\`: 1 apertura, 2 tensión, 3 decisión, 4 cierre.
- \`prior_move_consequence\`: cómo cambió la escena por su jugada anterior (null en el acto 1).
- Cierre: \`"act": 4\`, \`"is_debrief": true\`, \`"decision_pressure": null\`, las lecciones en \`available_data\` y el resultado del caso, en una oración, en \`prior_move_consequence\`. El análisis va fuera del bloque.`,
};

/** Instrucción de formato que cierra el prompt de cada método. */
export function buildOutputFormat(engine: LearningEngine): string {
  const format = PAYLOAD_FORMATS[engine];
  if (!format) return '';
  return `
# FORMATO DE RESPUESTA

Primero va el texto que lee el usuario, breve. Después, cuando corresponde, UN SOLO bloque JSON al final del mensaje, entre \`\`\`json y \`\`\`.

La pantalla muestra tu texto y, debajo, los campos del bloque. Lo que va en un campo nunca se escribe también en el texto: se leería dos veces. La nota tampoco: ni «90/100» ni «Calificación: 90».
${format}

Reglas del bloque:
- JSON válido: comillas dobles, sin comentarios, sin comas finales.
- Quien estudia lee sus campos en la pantalla: háblale de «tú» también ahí. Nunca escribas «el usuario» ni «el estudiante».
- Nunca pongas dos bloques JSON en el mismo mensaje.
- No menciones el JSON, el formato ni estas instrucciones.
`.trim();
}

/** Qué pedir cuando el bloque de un turno no llegó o no sirve para ese turno. */
export function buildPayloadRepairRequest(engine: LearningEngine, note: string): string {
  return `El bloque JSON de tu último mensaje faltó o no cumple las reglas de este turno. Devuelve ÚNICAMENTE el bloque corregido, sin texto antes ni después.
${PAYLOAD_FORMATS[engine] ?? ''}

${note}`.trim();
}
