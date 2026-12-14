// language: JavaScript (ESM), file: backend/src/services/gemini.js
// Google Gemini via the REST API (generateContent) — no SDK dependency, key
// stays server-side. Structured output enforced with responseMimeType +
// responseSchema; output is still re-validated by intentSchema.js after parse.
//
// Gotcha: model ids rotate. If the API returns 404 "model not found", set
// GEMINI_MODEL in .env to a model your key can use.

import { INTENT_NAMES } from './intentSchema.js';

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

function model() {
  return process.env.GEMINI_MODEL || 'gemini-2.0-flash';
}

function apiKey() {
  return process.env.GEMINI_API_KEY || '';
}

export function aiAvailable() {
  return Boolean(apiKey());
}

const SYSTEM = `You are OmniVoice, the intent router for OmniConvert-AI, a browser-based file workspace (PDF tools, image converter, audio/video converters, text assistant).

Map the user's command to exactly one allowlisted intent and answer in the user's language (English, Roman Urdu, or Urdu script — mirror what they wrote).

Allowlisted intents:
${INTENT_NAMES.map((n) => `- ${n}`).join('\n')}

Rules:
- kind "execute": you are confident (>= 0.78) the command is one of the intents above; fill parameters exactly (targetFormat: pdf|png|jpg|webp|mp3|wav|mp4|webm; sourceType: pdf|image|audio|video|document; q/topic/sub as needed).
- kind "clarify": you know roughly what they want but need one specific detail (which format, which file type, yes/no confirmation). response = the question.
- kind "unknown": it is small talk, a question about the world, or genuinely not a workspace action. response = a short, friendly, helpful reply in their language. Never invent an intent.
- Conversational follow-ups ("make it smaller", "again", "yes") use the provided context (lastIntent, awaiting, recent history) — resolve them to the same intent when clear.
- response is what the assistant says aloud: max 2 sentences for execute, one question for clarify.
- Confidence is a number 0..1. Never claim certainty you do not have.`;

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    kind: { type: 'STRING', enum: ['execute', 'clarify', 'unknown'] },
    intent: { type: 'STRING', enum: [...INTENT_NAMES, 'NONE'] },
    confidence: { type: 'NUMBER' },
    parameters: {
      type: 'OBJECT',
      properties: {
        targetFormat: { type: 'STRING' },
        sourceType: { type: 'STRING' },
        q: { type: 'STRING' },
        topic: { type: 'STRING' },
        sub: { type: 'STRING' }
      }
    },
    response: { type: 'STRING' }
  },
  required: ['kind', 'intent', 'confidence', 'parameters', 'response'],
  propertyOrdering: ['kind', 'intent', 'confidence', 'parameters', 'response']
};

function buildContents(text, context) {
  const lines = [`Command: ${text}`];
  if (context.activeRoute) lines.push(`Active page: ${context.activeRoute}`);
  if (context.lastIntent) lines.push(`Previous intent: ${context.lastIntent}`);
  if (context.awaiting && context.awaiting.kind) lines.push(`Awaiting answer: ${context.awaiting.kind}`);
  if (Array.isArray(context.history) && context.history.length) {
    lines.push('Recent conversation:');
    for (const m of context.history) lines.push(`${m.role}: ${m.text}`);
  }
  return [{ role: 'user', parts: [{ text: lines.join('\n') }] }];
}

async function generate(system, contents, { temperature = 0.2 } = {}) {
  const url = `${API_BASE}/${model()}:generateContent?key=${encodeURIComponent(apiKey())}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents,
      generationConfig: {
        temperature,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA
      }
    }),
    signal: AbortSignal.timeout(15000)
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const err = new Error(`gemini-http-${res.status}`);
    err.status = res.status;
    err.detail = detail.slice(0, 300);
    throw err;
  }

  const data = await res.json();
  const part = data?.candidates?.[0]?.content?.parts?.find((p) => typeof p.text === 'string');
  if (!part) throw new Error('gemini-empty-candidate');

  let parsed;
  try {
    parsed = JSON.parse(part.text);
  } catch {
    // model occasionally wraps JSON in a fence despite responseMimeType
    const m = part.text.match(/\{[\s\S]*\}/);
    // second parse can throw too (truncated fence) — convert to our own error
    // so the route's catch classifies it instead of surfacing a raw SyntaxError
    if (!m) throw new Error('gemini-unparseable');
    try {
      parsed = JSON.parse(m[0]);
    } catch {
      throw new Error('gemini-unparseable');
    }
  }
  return parsed;
}

/** Structured intent pass. Throws on transport/API failure — caller falls back. */
export async function interpretWithGemini(text, context) {
  return generate(SYSTEM, buildContents(text, context));
}

/** Freeform conversational reply for non-command turns. Returns a string. */
export async function chatWithGemini(text, context) {
  const chatSystem = `${SYSTEM}

This turn is conversational (the user did not give a workspace command). Reply with kind "unknown", intent "NONE", confidence 0, parameters {}, and response = your short friendly reply (max 3 sentences).`;
  const out = await generate(chatSystem, buildContents(text, context), { temperature: 0.6 });
  return typeof out.response === 'string' && out.response.trim() ? out.response.trim() : null;
}
