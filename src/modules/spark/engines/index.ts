// Engine orchestrator — routes session creation to the correct
// prompt builder and validates engine-specific requirements.

import type {
  CreateSessionRequest,
  EngineContext,
} from '../types';
import { buildMasterSystemPrompt } from '../prompts/master-system';
import { ENGINE_LABELS, ENGINE_TOPIC_LIMITS } from './catalog';

export interface EngineConfig {
  systemPrompt: string;
  requiresPersona: boolean;
  supportsMultiTopic: boolean;
  minTopics: number;
  maxTopics: number;
}

export function buildEngineConfig(
  req: CreateSessionRequest,
  ctx: EngineContext
): EngineConfig {
  // Test engines use /api/tests/* flow, not the chat session flow
  if (req.engine === 'test_alternativas' || req.engine === 'test_desarrollo') {
    throw new Error('Las pruebas usan /api/tests/generate, no /api/sessions.');
  }

  validateEngineRequest(req);

  return {
    systemPrompt: buildMasterSystemPrompt(req.engine, ctx),
    requiresPersona: req.engine === 'roleplay',
    supportsMultiTopic: req.engine === 'bridge_builder',
    minTopics: ENGINE_TOPIC_LIMITS[req.engine].min,
    maxTopics: ENGINE_TOPIC_LIMITS[req.engine].max,
  };
}

function validateEngineRequest(req: CreateSessionRequest): void {
  const { min, max } = ENGINE_TOPIC_LIMITS[req.engine];
  const label = ENGINE_LABELS[req.engine];
  const count = new Set(req.topic_ids).size;

  if (count < min) {
    throw new Error(`${label} necesita al menos ${min} ${min === 1 ? 'tema' : 'temas'}.`);
  }
  if (count > max) {
    throw new Error(`${label} admite como máximo ${max} ${max === 1 ? 'tema' : 'temas'}.`);
  }
  if (req.engine === 'roleplay' && !req.persona?.trim()) {
    throw new Error('Caso real necesita un personaje.');
  }
}
