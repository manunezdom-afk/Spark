# Spark — Notas para agentes

Spark es la app de aprendizaje activo del ecosistema FOCUS OS. Vive junto a Focus (calendario+IA) y Kairos (notas académicas) en `/Users/martinnunezdominguez/Developer/`. Comparte el proyecto Supabase con los hermanos.

## Reglas no negociables

- **Copy en español neutral con "tú", nunca voseo.** No usar: vos, tenés, sos, querés, podés, hacé, decime, mirá, acá. Sí: tú, tienes, eres, quieres, puedes, haz, dime, mira, aquí. (Misma regla que Kairos — `/Users/martinnunezdominguez/Developer/kairos/CLAUDE.md`).
- **Sin emojis en UI.** El design system del ecosistema lo prohíbe. Usar Lucide icons con `strokeWidth={1.5}`.
- **Sin chat bubbles tradicionales.** El coach habla en `ChallengeCard` (borde izquierdo `#C97B3F`, etiquetado como Nova). El usuario responde en `UserResponseBubble` minimal alineado a la derecha. Nova es la IA del ecosistema y dentro de Spark hace de coach de estudio: contextual, accionable, sin mensajes de chat genéricos.
- **Las claves en `.env.local` nunca se commitean.**

## Boundaries con Focus y Kairos

- Focus dueño del calendario (`focus_events`). Spark **sólo lee** `title` y `start_time` para saber cuándo es la próxima prueba (`getNextDeadline()`). Focus no marca cuáles son pruebas: se reconocen por el título en `lib/spark/exams.ts`.
- Kairos dueño de las notas. Spark **no escribe** ahí. Spark lee `kairos_snapshots.data` (pull-only) para inyectar contexto de notas en prompts cuando una topic tiene `source_note_ids`.
- **Contrato del snapshot de Kairos:** Kairos sube el envelope crudo de zustand-persist `{ state: { subjects, sessions, blocks, extractions, ... }, version }`. `getKairosSnapshot()` en `lib/spark/kairos-bridge.ts` desempaca `.state` antes de devolverlo. Si tocas el bridge, respetá ese envelope o todo se rompe sin error visible (la query devuelve null y los prompts pierden el contexto).
- Mismo `auth.users` y `auth.uid()` para los tres. Las RLS policies de Spark filtran por `user_id = auth.uid()`.

## Arquitectura crítica

- **Backend en Route Handlers, no Server Actions** (excepto onboarding form). El streaming SSE para `/api/sessions/[id]/message` necesita Response stream nativo.
- **La IA** es la de Focus: OpenAI, `gpt-5.6-luna` (se cambia con `SPARK_MODEL`). Todo pasa por `lib/ai/nova.ts`: `streamNova` (sesiones), `askNova` (texto) y `askNovaForJson` (JSON con forma exacta, descrita con `lib/ai/schema.ts`). La IA escribe los campos en el orden de la forma: lo que tiene que razonar va antes que lo que decide (la explicación antes que las opciones, los huecos antes que la nota).
- **Gasto:** el tope diario que Focus lleva en su base no cuenta lo de Spark. Aquí lo frenan el límite por persona y el que tenga la clave en OpenAI.
- **JSON payloads:** el modelo emite ` ```json …``` ` al final de cada turn assistant. `extractJsonPayload` (en `lib/streaming/sse.ts`) lo parsea server-side y `payload-guards.ts` lo valida. Si falta o llega roto, se pide ese bloque una vez más; si tampoco llega, se guarda el turn sin payload y la conversación sigue (en Cazar errores y en Comparar no: sin los errores o los casos no hay nada que hacer).
- **El paso lo lleva Spark, no la IA.** `modules/spark/steps.ts` calcula qué turno toca y se lo dice a Nova en un mensaje aparte (`developer`) al final de la conversación, que no se guarda. `fitToStep` descarta el bloque que no es de ese paso: con la IA real, Nova repetía la pregunta o no cerraba. La pantalla muestra el texto y los campos del bloque: en las instrucciones, cada cosa va en un solo lado. Si cambian los turnos de un método, cambian ahí, en `prompts/master-system.ts` y en `progress.ts`.
- **Métodos que se ofrecen y métodos retirados:** `METHOD_GROUPS` (en `modules/spark/engines/catalog.ts`) dice cuáles se ofrecen. `devils_advocate`, `bridge_builder` y `roleplay` ya no, pero sus sesiones viejas se abren y se terminan: no borrar su pantalla ni sus pasos. `recall` y `cloze` no usan a Nova (`usesNova`): se corrigen contra los apuntes en `/api/sessions/[id]/recall`.
- **La sesión la manda el servidor.** Cada mensaje dice cuántos turns conoce la pantalla (`known`). `planMessage` (en `modules/spark/conversation.ts`) decide si se guarda, si solo falta la respuesta o si la pantalla iba atrasada (volver atrás, conexión cortada, otro dispositivo). Nunca guardar como respuesta algo que el usuario no escribió.
- **Apuntes largos:** nunca van enteros a Nova. En una sesión, `getSessionTopics` (en `lib/spark/session-topics.ts`) deja en `summary` solo la parte que toca y en `part` cuál es. En lo demás, pasar por `clipMaterial`, `spreadMaterial` o `findMaterial`. `getTopics` no trae el texto: solo `has_notes`.
- **Navegadores:** el piso es iOS 15.4. Una expresión con `(?<=…)` o `(?<!…)` impide abrir la pantalla entera antes de iOS 16.4; ESLint la rechaza.
- **Límite diario:** `spark_rate_limits (user_id, day, count)`. 100 respuestas al día, 30 sin cuenta (`lib/spark/limits.ts`). `getAiUsage` antes de llamar al modelo y `spendAiUse` cuando responde. Terminar una sesión no mira el cupo.
- **Lecturas a Supabase:** con `rows()` / `row()` de `lib/supabase/read.ts`. Un fallo de lectura no es «no hay nada»: tiene que llegar a la pantalla de error.
- **Navegación:** no acompañar `router.push` con `router.refresh`: la pantalla nueva esperaría a las dos. `FreshOnBack` pone al día las listas al volver atrás y `NavigationNudge` evita un fallo del React que trae Next 15 (al subir a Next 16 se puede quitar). Si cambia quién está conectado, usar `openApp()`.
- **SM-2:** el algoritmo está en `modules/spark/scheduler/sm2.ts`. Nunca modificarlo sin tests pasando.

## Flujo de session.complete

1. Cargar todos los turns de la sesión
2. Llamar al modelo con `prompts/evaluator.ts` → nota, errores, errores superados y tarjetas
3. `saveLearningOutcome` (en `lib/spark/outcome.ts`, también lo usan las pruebas) cierra la sesión y para cada tema:
   - `quality = scoreToQuality(score)`
   - `sm2(state, quality)` → calcular `ease_factor`, `interval_days`, `next_review_at`
   - Upsert `spark_mastery_states`: `mastery_score` es el promedio de sus sesiones, `total_sessions++`
4. Registra los errores (sin repetir los parecidos), marca los superados y agrega las tarjetas a `spark_flashcards`

## Lo que NO incluye el MVP

- Push real / cron de daily-reviews → lo reemplaza el plan del día en `/dashboard`
- Command palette ⌘K
- Push activo Kairos → Spark (hoy es pull-only desde el snapshot; Kairos no notifica cuando hay topics nuevos)
- Capacitor / iOS nativo

## Convenciones de código

- Prefiero `function` declarations para componentes server, arrow functions para client.
- Nada de `any`. Si necesitas escapar el sistema de tipos, comentar por qué.
- Imports: agrupados (externos → `@/lib` → `@/components` → `@/modules` → relativos), separados por línea en blanco.
- Estados de carga: usar siempre `disabled={busy}` en botones, "Cargando…" / "Guardando…" / "Verificando…" como label.
- Nunca crear archivos `*.md` sin que el usuario lo pida. Excepción: README, CLAUDE.md.

## Comandos

```bash
npm run dev               # dev server (localhost:3000)
npm run build             # producción
npm run lint              # eslint flat config (next/core-web-vitals + typescript)
npm run test              # vitest watch (sm2, engines, sse)
npx tsc --noEmit          # type-check estricto
```
