import { describe, expect, it } from "vitest";
import {
  buildConversation,
  isHintRequest,
  planMessage,
} from "@/modules/spark/conversation";
import { buildMasterSystemPrompt } from "@/modules/spark/prompts/master-system";
import { PAYLOAD_FORMATS } from "@/modules/spark/prompts/payload-formats";
import { validatePayloadForEngine } from "@/modules/spark/types/payload-guards";
import { stripJsonBlock } from "@/lib/streaming/sse";
import type { EngineContext, LearningEngine } from "@/modules/spark/types";
import { turns } from "./helpers";

const ENGINES: LearningEngine[] = ["socratic", "debugger", "devils_advocate", "bridge_builder", "roleplay", "feynman"];

const ctx: EngineContext = {
  user: {
    id: "", user_id: "u", career: "Biología", user_role: null, active_projects: [], personal_goals: [],
    learning_style: null, custom_context: null, created_at: "", updated_at: "",
  },
  topics: [{
    id: "t", user_id: "u", title: "Fotosíntesis", summary: "Cómo la planta fabrica azúcar", source_note_ids: [], tags: [],
    has_notes: true,
    category: null, is_archived: false, is_demo: false, kairos_subject_id: null, kairos_color: null, created_at: "", updated_at: "",
  }],
  mastery: [],
  error_patterns: [],
  days_to_deadline: null,
  prior_turns: [],
  persona: "Dueña de un vivero",
  scenario: "Sus plantas se están secando",
};

describe("instrucciones del entrenador", () => {
  it.each(ENGINES)("%s sabe de qué tema se trata y qué formato usar", (engine) => {
    const prompt = buildMasterSystemPrompt(engine, ctx);
    expect(prompt).toContain("Fotosíntesis");
    expect(prompt).toContain("Cómo la planta fabrica azúcar");
    expect(prompt).toContain("# FORMATO DE RESPUESTA");
    expect(prompt).not.toMatch(/undefined|\bnull,\s*null\b|\[object/);
  });

  it("Caso real recibe el personaje y la situación; los demás no", () => {
    expect(buildMasterSystemPrompt("roleplay", ctx)).toContain("Dueña de un vivero");
    expect(buildMasterSystemPrompt("roleplay", ctx)).toContain("Sus plantas se están secando");
    expect(buildMasterSystemPrompt("socratic", ctx)).not.toContain("Dueña de un vivero");
  });

  it.each(ENGINES)("el ejemplo de formato de %s es JSON que la pantalla acepta", (engine) => {
    const blocks = [...(PAYLOAD_FORMATS[engine] ?? "").matchAll(/```json\n([\s\S]*?)\n```/g)];
    expect(blocks.length).toBeGreaterThan(0);
    for (const [, json] of blocks) {
      expect(validatePayloadForEngine(engine, JSON.parse(json))).not.toBeNull();
    }
  });
});

describe("buildConversation", () => {
  it("siempre empieza con el usuario y nunca termina en Nova tras responder", () => {
    const messages = buildConversation(turns(["assistant", "¿Por qué?"], ["user", "Por la luz"]));
    expect(messages.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
  });
  it("no envía mensajes vacíos", () => {
    expect(buildConversation(turns(["assistant", "  "]))).toHaveLength(1);
  });
  it("la indicación del turno va al final y aparte: no es algo que haya dicho quien estudia", () => {
    expect(buildConversation([], "Paso 1").at(-1)).toEqual({ role: "developer", content: "Paso 1" });
    expect(buildConversation([]).at(-1)?.content).toBe("Inicia la sesión.");
    const messages = buildConversation(turns(["assistant", "¿Por qué?"], ["user", "Por la luz"]), "Paso 2");
    expect(messages.map((m) => m.role)).toEqual(["user", "assistant", "user", "developer"]);
    expect(messages.at(-2)?.content).toBe("Por la luz");
  });
});

describe("turnos", () => {
  it("reconoce las pistas nuevas y las de sesiones anteriores", () => {
    expect(isHintRequest("[Pista] Dame una")).toBe(true);
    expect(isHintRequest("Pista, por favor. Una sola, mínima.")).toBe(true);
    expect(isHintRequest("La pista está en la luz")).toBe(false);
  });
  it("nunca muestra un bloque a medio escribir", () => {
    expect(stripJsonBlock('Hola\n```json\n{"type":')).toBe("Hola");
  });
});

describe("qué hacer con lo que manda la pantalla", () => {
  const asked = turns(["assistant", "¿Qué es?"]);
  const waiting = turns(["assistant", "¿Qué es?"], ["user", "Un proceso"]);
  const further = turns(["assistant", "¿Qué es?"], ["user", "Un proceso"], ["assistant", "¿Por qué?"]);

  it("una respuesta nueva se guarda", () => {
    expect(planMessage({ content: "Un proceso", known: 1 }, asked)).toBe("save");
    expect(planMessage({ content: "Un proceso" }, asked)).toBe("save");
  });

  it("empezar o reintentar no guarda nada: solo pide lo que falta", () => {
    expect(planMessage({ retry: true, known: 0 }, [])).toBe("reply");
    expect(planMessage({ retry: true, known: 2 }, waiting)).toBe("reply");
    expect(planMessage({ retry: true, known: 1 }, asked)).toBe("sync");
  });

  it("volver a una sesión empezada nunca guarda el arranque como respuesta", () => {
    expect(planMessage({ content: "[Inicio] Comienza la sesión." }, asked)).toBe("sync");
    expect(planMessage({ content: "[Inicio] Comienza la sesión." }, [])).toBe("reply");
  });

  it("si la pantalla iba atrasada, se pone al día en vez de contestar otra pregunta", () => {
    expect(planMessage({ content: "Un proceso", known: 1 }, further)).toBe("sync");
    expect(planMessage({ content: "Un proceso", known: 1 }, waiting)).toBe("reply");
  });
});
