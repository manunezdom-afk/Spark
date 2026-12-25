# Spark — Entrenador cognitivo

Spark es el motor de aprendizaje activo de FOCUS OS. No memorizas: entrenas. Los métodos se eligen según lo que falta:

- **Para entender:** Preguntas guiadas, Método Feynman y Comparar.
- **Para recordar:** De memoria, Completar y las tarjetas.
- **Para la prueba:** Resolver ejercicios, Examen oral y Cazar errores, además de las pruebas de alternativas y de desarrollo.

De memoria y Completar salen de los apuntes y no usan IA, así que funcionan siempre; los demás los conduce Nova. Al terminar hay nota, errores para corregir y tarjetas que vuelven justo antes de que las olvides.

Los apuntes se escriben, se pegan o se suben en un archivo (PDF, Word, PowerPoint o texto). Si son largos, se entrenan por partes, una por sesión.

> Es una de las tres apps del ecosistema. Vive junto a Focus (calendario+IA) y Kairos (notas académicas).

## Stack

- **Next.js 15** App Router + **React** + **TypeScript** strict
- **Tailwind 3** + **shadcn/ui** (Radix primitives) + **Lucide icons**
- **Supabase** (Auth + Postgres + RLS, mismo proyecto que Focus/Kairos)
- **Anthropic SDK** — Claude Sonnet 4.6 (sesiones y su nota) + Claude Haiku 4.5 (pruebas, tarjetas y preguntas sueltas). Los modelos se eligen en `src/lib/ai/claude.ts`
- **pdf.js** (PDF) + **fflate** (Word y PowerPoint) para leer archivos en el navegador
- **next-pwa** + Vitest

## Setup

```bash
cp .env.local.example .env.local       # llenar SUPABASE + ANTHROPIC keys
npm install
npm run dev                              # http://localhost:3000
```

Las tablas se crean con las migraciones de `supabase/migrations`, en orden de nombre (Supabase SQL Editor o CLI). Una migración nueva se aplica **antes** de publicar el código que la necesita. Los métodos son la excepción: uno que la tabla no conoce funciona igual, y sus sesiones se guardan con una marca (ver `createSession`).

## Estructura

```
src/
  app/
    page.tsx           # portada: se juega una ronda antes de entrar
    login/             # código de 6 dígitos, Google o entrar sin cuenta
    onboarding/        # primer entrenamiento
    auth/callback/     # vuelta de Google
    ~offline/          # lo que se ve sin internet
    (app)/             # la app: Sidebar (escritorio) + MobileNav (teléfono)
      dashboard/       # Hoy: el próximo paso, lo pendiente y la semana
      topics/          # temas según lo que necesitan; en cada uno, su avance y sus apuntes
      sessions/        # historial, new (elegir método), [id], [id]/summary
      tests/           # new, [sessionId], [sessionId]/results
      flashcards/      # Repaso: mazos, [deck] y review (repasar o practicar)
      mastery/         # Progreso: cómo vas, la escalera de temas y la constancia
      errors/          # errores que se repiten
      cuenta/          # perfil, fechas, límite del día, instalar
    api/
      sessions/        # crear, listar, /:id/message (SSE), /:id/complete, /:id/recall
      tests/           # generate, submit
      topics/          # crear, editar, borrar, ejemplo
      flashcards/      # crear, /:id corregir o borrar, /:id/review
      nova/            # preguntar, resumir, tarjetas desde apuntes
      bridge/kairos/   # traer materias y apuntes de Kairos
      account/claim/   # pasar lo del invitado a su cuenta

  components/          # por área: training, session, setup, results, topics, notes…
    session/experiences/  # una pantalla por método
    ui/                   # Button, Dialog, Input, Textarea…

  modules/spark/       # IP del proyecto (no tocar a la ligera)
    engines/           # catálogo y colores de los métodos
    prompts/           # instrucciones del entrenador y del evaluador
    conversation.ts    # qué se guarda y qué se le manda a la IA
    steps.ts           # qué paso le toca a Nova en cada turno
    progress.ts        # en qué paso va cada método
    scheduler/sm2.ts   # SuperMemo 2
    types/             # payloads + dominio, con sus validadores

  lib/
    spark/             # consultas, plan del día, límites, resultados, Kairos
    notes/             # leer un archivo: de PDF, Word o PowerPoint a apuntes
    streaming/         # SSE: servidor (sse.ts) y navegador (client.ts)
    auth/              # sesión, invitados, mensajes
    supabase/          # server (SSR), client (browser) y read (lecturas seguras)
```

## Flujo principal

1. Portada → «Empezar ahora» (sin cuenta) o `/login` → `/onboarding` propone el primer entrenamiento.
2. `/dashboard` (Hoy) calcula el próximo paso: repasar, corregir un error, entrenar lo más débil o un simulacro si hay una prueba cerca. Las fechas salen de Focus y de `/cuenta`.
3. `/sessions/[id]` → cada método tiene su pantalla y sus pasos. Nova responde en streaming y el avance queda guardado: se puede salir y volver.
4. Al terminar, el evaluador pone nota, registra errores y crea tarjetas; SM-2 agenda el próximo repaso.
5. `/mastery` (Progreso) → cuántos temas están firmes, cuál está por subir y con qué nota. El dominio es el promedio de las notas de un tema; su historia se rehace desde las sesiones (`lib/spark/mastery.ts`), no se guarda aparte.
6. `/flashcards` (Repaso) → lo que toca hoy, los mazos por tema y lo que viene en la semana. Las tarjetas también se escriben a mano o se pegan en lista; practicar no mueve las fechas de las que se aciertan.

Quien entra sin cuenta conserva todo al crearla (`lib/spark/claim-guest.ts`).

## Tests

```bash
npm run test       # Vitest
npm run lint       # ESLint flat config
npx tsc --noEmit   # type-check
npm run build      # build de producción
```

## Decisiones de diseño

- **No es chatbot.** Nova pregunta en una tarjeta (`ChallengeCard`) y se responde en un solo campo.
- **Streaming SSE** con eventos (`user-turn`, `turns`, `text-delta`, `payload`, `warning`, `done`, `error`). El payload se parsea server-side al final del stream y se manda como evento separado, así el cliente no parsea JSON parcial.
- **El archivo no sale del dispositivo.** `lib/notes` lo lee en el navegador y a Spark solo llega su texto, que queda como los apuntes del tema. El lector de PDF se descarga cuando alguien elige el primero.
- **Apuntes largos, por partes.** Una sesión trabaja con unas 2.000 palabras. Si el tema tiene más, cada sesión toma la parte que sigue (`lib/spark/session-topics.ts`). Las pruebas, las tarjetas y el resumen toman algo de todas, y las preguntas a Nova, los pasajes que vienen al caso (`lib/spark/find-material.ts`).
- **Sin internet** sale una pantalla propia que se abre sola cuando vuelve. En el dispositivo no quedan guardadas las pantallas ni los datos de la persona.
- **Límite diario:** 100 respuestas de Nova por persona, 30 sin cuenta (`spark_rate_limits`).
- **Sin push en el MVP.** En su lugar, Hoy dice qué toca.

## Roadmap post-MVP

- Web Push real + cron diario para los repasos
- Command palette ⌘K
- App de teléfono (Capacitor) si gana tracción
