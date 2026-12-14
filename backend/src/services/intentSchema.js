// language: JavaScript (ESM), file: backend/src/services/intentSchema.js
// Server-side mirror of the frontend action registry. AI output is DATA:
// every Gemini response is re-validated here before it reaches a client,
// and /execute re-checks the exact object about to run (defense in depth).

export const ALLOWED_INTENTS = {
  NAVIGATE_TO_PDF:    { params: {} },
  NAVIGATE_TO_IMAGE:  { params: { sub: 'string?' } },
  NAVIGATE_TO_VIDEO:  { params: {} },
  NAVIGATE_TO_AUDIO:  { params: {} },
  NAVIGATE_TO_MEDIA:  { params: {} },
  NAVIGATE_TO_HOME:   { params: {} },
  OPEN_DASHBOARD:     { params: {} },
  OPEN_HISTORY:       { params: {} },
  OPEN_OMNIVOICE:     { params: {} },
  OPEN_VOICE_HISTORY: { params: {} },
  OPEN_SETTINGS:      { params: {} },
  SUMMARIZE_DOCUMENT: { params: {} },
  EXPLAIN_DOCUMENT:   { params: {} },
  FIND_KEY_POINTS:    { params: {} },
  EXTRACT_KEY_INFO:   { params: {} },
  GENERATE_MCQS:      { params: {} },
  CONVERT_FILE:       { params: { targetFormat: 'string', sourceType: 'string?' } },
  COMPRESS_FILE:      { params: { sourceType: 'string' } },
  READ_DOCUMENT:      { params: {} },
  SEARCH_FILES:       { params: { q: 'string' } },
  SHOW_HELP:          { params: { topic: 'string?' } },
  CLEAR_CONVERSATION: { params: {}, sensitive: true }
};

export const INTENT_NAMES = Object.keys(ALLOWED_INTENTS);

const KINDS = new Set(['execute', 'clarify', 'unknown']);
const EXECUTE_MIN_CONFIDENCE = 0.7;

function checkParams(intent, raw) {
  const schema = ALLOWED_INTENTS[intent].params;
  const params = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {};

  for (const [key, value] of Object.entries(params)) {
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
    if (base === 'string') {
      const trimmed = String(value).trim();
      if (!trimmed) return { ok: false, reason: `param-empty:${key}` };
      if (trimmed.length > 200) return { ok: false, reason: `param-too-long:${key}` };
      out[key] = trimmed;
    }
  }

  for (const [key, declared] of Object.entries(schema)) {
    if (!declared.endsWith('?') && out[key] === undefined) {
      return { ok: false, reason: `param-missing:${key}` };
    }
  }
  return { ok: true, params: out };
}

/**
 * Validate/normalize raw AI output into the frontend interpretation contract.
 * Never throws — returns {ok:false, reason} so callers can answer honestly.
 * @returns {{ok:true, kind:string, intent:string|null, confidence:number,
 *            parameters:object, response:string} | {ok:false, reason:string}}
 */
export function validateAIOutput(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, reason: 'not-an-object' };
  }
  const kind = String(raw.kind || '').toLowerCase();
  if (!KINDS.has(kind)) return { ok: false, reason: 'bad-kind' };

  const response = typeof raw.response === 'string' ? raw.response.trim().slice(0, 600) : '';
  if (!response) return { ok: false, reason: 'missing-response' };

  let confidence = Number(raw.confidence);
  if (!Number.isFinite(confidence)) confidence = kind === 'execute' ? 0 : 0.5;
  confidence = Math.max(0, Math.min(1, confidence));

  const rawIntent = raw.intent && raw.intent !== 'NONE' ? String(raw.intent) : null;

  if (kind === 'unknown') {
    return { ok: true, kind: 'unknown', intent: null, confidence, parameters: {}, response };
  }

  if (kind === 'clarify') {
    // intent is optional on clarification (it may be an ambiguity question)
    if (rawIntent && !Object.prototype.hasOwnProperty.call(ALLOWED_INTENTS, rawIntent)) {
      return { ok: false, reason: 'intent-not-allowlisted' };
    }
    return { ok: true, kind: 'clarify', intent: rawIntent, confidence, parameters: {}, response };
  }

  // kind === 'execute'
  if (!rawIntent || !Object.prototype.hasOwnProperty.call(ALLOWED_INTENTS, rawIntent)) {
    return { ok: false, reason: 'intent-not-allowlisted' };
  }
  const checked = checkParams(rawIntent, raw.parameters);
  if (!checked.ok) return checked;

  // low-confidence "execute" degrades to a clarification instead of running
  if (confidence < EXECUTE_MIN_CONFIDENCE) {
    return {
      ok: true, kind: 'clarify', intent: rawIntent, confidence,
      parameters: {}, response: response || 'Could you confirm that?'
    };
  }

  return { ok: true, kind: 'execute', intent: rawIntent, confidence, parameters: checked.params, response };
}
