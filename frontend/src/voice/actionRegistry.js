// language: JavaScript (ESM), file: frontend/src/voice/actionRegistry.js
// The security core: AI output is DATA. Only allowlisted intents with schema-valid
// parameters ever reach an executor. No eval, no arbitrary code, ever.

import { INTENTS, CONFIDENCE } from './constants.js';

/* executor  — which function in actionExecutors.js may run this intent
   params    — schema: 'string' | 'string?' (optional) — types enforced
   sensitive — true means the engine must obtain an explicit confirmation first */
export const REGISTRY = {
  NAVIGATE_TO_PDF:    { executor: 'navigate', params: {}, sensitive: false },
  NAVIGATE_TO_IMAGE:  { executor: 'navigate', params: { sub: 'string?' }, sensitive: false },
  NAVIGATE_TO_VIDEO:  { executor: 'navigate', params: {}, sensitive: false },
  NAVIGATE_TO_AUDIO:  { executor: 'navigate', params: {}, sensitive: false },
  NAVIGATE_TO_MEDIA:  { executor: 'navigate', params: {}, sensitive: false },
  NAVIGATE_TO_HOME:   { executor: 'navigate', params: {}, sensitive: false },
  OPEN_DASHBOARD:     { executor: 'dashboard', params: {}, sensitive: false },
  OPEN_HISTORY:       { executor: 'history', params: {}, sensitive: false },
  OPEN_OMNIVOICE:     { executor: 'navigate', params: {}, sensitive: false },
  OPEN_VOICE_HISTORY: { executor: 'navigate', params: {}, sensitive: false },
  OPEN_SETTINGS:      { executor: 'navigate', params: {}, sensitive: false },
  SUMMARIZE_DOCUMENT: { executor: 'summarize', params: {}, sensitive: false },
  EXPLAIN_DOCUMENT:   { executor: 'explain', params: {}, sensitive: false },
  FIND_KEY_POINTS:    { executor: 'keyPoints', params: {}, sensitive: false },
  EXTRACT_KEY_INFO:   { executor: 'keyPoints', params: {}, sensitive: false },
  GENERATE_MCQS:      { executor: 'mcqs', params: {}, sensitive: false },
  CONVERT_FILE:       { executor: 'convert', params: { targetFormat: 'string', sourceType: 'string?' }, sensitive: false },
  COMPRESS_FILE:      { executor: 'compress', params: { sourceType: 'string' }, sensitive: false },
  READ_DOCUMENT:      { executor: 'read', params: {}, sensitive: false },
  SEARCH_FILES:       { executor: 'search', params: { q: 'string' }, sensitive: false },
  SHOW_HELP:          { executor: 'help', params: { topic: 'string?' }, sensitive: false },
  CLEAR_CONVERSATION: { executor: 'clear', params: {}, sensitive: true }
};

export function isAllowlisted(intent) {
  return Object.prototype.hasOwnProperty.call(REGISTRY, intent);
}

/**
 * Defense-in-depth validation of an interpretation object.
 * @returns {{ok: true} | {ok: false, reason: string}}
 */
export function validateInterpretation(interp) {
  if (!interp || typeof interp !== 'object') return { ok: false, reason: 'not-an-object' };
  const { intent, parameters = {}, confidence } = interp;

  if (typeof intent !== 'string' || !isAllowlisted(intent)) {
    return { ok: false, reason: 'intent-not-allowlisted' };
  }
  if (INTENTS.indexOf(intent) === -1) {
    return { ok: false, reason: 'intent-not-in-catalog' };
  }
  if (typeof confidence === 'number' && confidence < CONFIDENCE.CLARIFY) {
    return { ok: false, reason: 'confidence-too-low' };
  }
  if (typeof parameters !== 'object' || parameters === null || Array.isArray(parameters)) {
    return { ok: false, reason: 'parameters-not-an-object' };
  }

  const schema = REGISTRY[intent].params;

  // every provided param must exist in the schema, be the right type and size
  for (const [key, value] of Object.entries(parameters)) {
    if (!Object.prototype.hasOwnProperty.call(schema, key)) {
      return { ok: false, reason: `param-not-allowed:${key}` };
    }
    const declared = schema[key];
    const optional = declared.endsWith('?');
    const base = declared.replace('?', '');
    if (value === undefined || value === null) {
      if (!optional) return { ok: false, reason: `param-missing:${key}` };
      continue;
    }
    if (typeof value !== base) return { ok: false, reason: `param-type:${key}` };
    if (base === 'string' && value.length > 200) return { ok: false, reason: `param-too-long:${key}` };
    if (base === 'string' && value.length === 0) return { ok: false, reason: `param-empty:${key}` };
  }

  // every required schema key must be present
  for (const [key, declared] of Object.entries(schema)) {
    if (!declared.endsWith('?') && (parameters[key] === undefined || parameters[key] === null)) {
      return { ok: false, reason: `param-missing:${key}` };
    }
  }

  return { ok: true };
}
