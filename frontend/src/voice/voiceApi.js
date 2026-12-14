// language: JavaScript (ESM), file: frontend/src/voice/voiceApi.js
// Client for the optional OmniVoice backend. Local-first: every call has a
// timeout, distinguishes "backend down / no key" from real answers, and the
// caller falls back to the local intent engine. The Gemini key never exists
// in this bundle — only the server ever sees it.

import { getUser } from '../lib/auth.js';

const API_BASE = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_OMNI_VOICE_API)
  || '/api/omni-voice';
const INTERPRET_TIMEOUT_MS = 3500;
const CHAT_TIMEOUT_MS = 5000;

/* Module-level connection state: after a transport failure, skip the backend
   for a cooldown so voice commands never wait on a dead server. */
let downUntil = 0;
const DOWN_COOLDOWN_MS = 30_000;

let session = null; // {email, token}

function backendLikelyUp() {
  return Date.now() >= downUntil;
}

function markDown() {
  downUntil = Date.now() + DOWN_COOLDOWN_MS;
}

function markUp() {
  downUntil = 0;
}

async function post(path, body, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const headers = { 'content-type': 'application/json' };
    if (session) headers['x-omni-session'] = session.token;
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: ctrl.signal
    });
    // SPA hosts answer unknown paths with index.html — not our API
    const type = res.headers.get('content-type') || '';
    if (!type.includes('application/json')) {
      markDown();
      return null;
    }
    const data = await res.json();
    return { status: res.status, data };
  } catch {
    markDown();
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/* Mint (or reuse) the demo session token for the signed-in demo user. */
async function ensureSession() {
  const user = getUser();
  const email = user?.email;
  if (!email) return false;
  if (session && session.email === email) return true;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3000);
  try {
    const res = await fetch(`${API_BASE}/session`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email }),
      signal: ctrl.signal
    });
    const type = res.headers.get('content-type') || '';
    if (!res.ok || !type.includes('application/json')) {
      if (!type.includes('application/json')) markDown();
      return false;
    }
    const data = await res.json();
    if (!data.token) return false;
    session = { email, token: data.token };
    markUp();
    return true;
  } catch {
    markDown();
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Ask the backend to interpret a command.
 * @returns {Promise<object|null>} normalized interpretation, or null when the
 * backend is unreachable / has no key / rejected the call (→ use local brain).
 */
export async function interpretRemote(text, context) {
  if (!backendLikelyUp()) return null;
  if (!(await ensureSession())) return null;

  const out = await post('/interpret', { text, context }, INTERPRET_TIMEOUT_MS);
  if (!out) return null;
  markUp();

  const { status, data } = out;
  if (status === 401) {
    session = null; // expired — retry once with a fresh token
    if (!(await ensureSession())) return null;
    const retry = await post('/interpret', { text, context }, INTERPRET_TIMEOUT_MS);
    if (!retry || retry.status !== 200) return null;
    return normalize(retry.data);
  }
  if (status === 429) return null; // rate limited → local brain, never block voice
  if (status !== 200) return null;
  return normalize(data);
}

function normalize(data) {
  if (!data || data.blocked || !data.kind) return null;
  // The remote schema sends no `awaiting`, so a clarify with an intent gets the
  // same pending-question shape the local engine uses — otherwise the follow-up
  // ("yes", "png") is re-interpreted from scratch instead of answering it.
  let awaiting = data.awaiting || null;
  if (!awaiting && data.kind === 'clarify' && data.intent) {
    const params = data.parameters || {};
    if (data.intent === 'CONVERT_FILE') awaiting = { kind: 'convert-target', intent: data.intent, params };
    else if (data.intent === 'COMPRESS_FILE') awaiting = { kind: 'file-type', intent: data.intent, params };
    else if (data.intent === 'SEARCH_FILES') awaiting = { kind: 'search-query', intent: data.intent, params };
    else awaiting = { kind: 'confirm', intent: data.intent, params };
  }
  return {
    kind: data.kind,
    intent: data.intent || null,
    confidence: typeof data.confidence === 'number' ? data.confidence : 0.5,
    parameters: data.parameters || {},
    response: String(data.response || ''),
    awaiting,
    confirmed: data.confirmed === true,
    source: 'gemini'
  };
}

/**
 * Conversational reply for turns the local engine flags as unknown.
 * @returns {Promise<string|null>}
 */
export async function chatRemote(text, context) {
  if (!backendLikelyUp()) return null;
  if (!(await ensureSession())) return null;

  const out = await post('/chat', { text, context }, CHAT_TIMEOUT_MS);
  if (!out || out.status !== 200) return null;
  markUp();
  const reply = out.data?.reply;
  return typeof reply === 'string' && reply.trim() ? reply.trim() : null;
}

/**
 * Server-side allowlist gate for AI-sourced executions.
 * @returns {Promise<true|false|null>} true = allowed, false = server rejected,
 * null = server unreachable (caller proceeds on its own local validation).
 */
export async function executeRemote(intent, parameters, confirmed) {
  if (!backendLikelyUp()) return null;
  if (!(await ensureSession())) return null;

  const out = await post('/execute', { intent, parameters, confirmed }, 3000);
  if (!out) return null;
  markUp();
  // 429 / 401 are transport-level conditions, not allowlist verdicts: fall back
  // to local validation (null) instead of showing a false "rejected" error.
  if (out.status === 429 || out.status === 401) return null;
  if (out.status !== 200) return false;
  return out.data?.allowed === true;
}

/* Test/reset hook — clears cooldown + session (used by tests, not the UI). */
export function resetApiState() {
  downUntil = 0;
  session = null;
}

/* ============================================================
   Persistence sync — best-effort. {db:false} or any failure
   means "keep localStorage as the source of truth"; nothing throws.
   ============================================================ */

async function getPersist(path, timeoutMs = 2500) {
  if (!backendLikelyUp()) return null;
  if (!(await ensureSession())) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'x-omni-session': session.token },
      signal: ctrl.signal
    });
    const type = res.headers.get('content-type') || '';
    if (!res.ok || !type.includes('application/json')) return null;
    markUp();
    return await res.json();
  } catch {
    markDown();
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function sendPersist(path, method, body, timeoutMs = 3000) {
  if (!backendLikelyUp()) return null;
  if (!(await ensureSession())) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: { 'content-type': 'application/json', 'x-omni-session': session.token },
      body: JSON.stringify(body),
      signal: ctrl.signal
    });
    const type = res.headers.get('content-type') || '';
    if (!res.ok || !type.includes('application/json')) return null;
    markUp();
    return await res.json();
  } catch {
    markDown();
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** @returns {Promise<Array|null>} remote messages, or null (use local). */
export async function pullRemoteHistory() {
  const data = await getPersist('/history');
  if (!data || !data.db || !Array.isArray(data.messages)) return null;
  return data.messages;
}

/** Push the local conversation snapshot; null = not saved remotely (fine). */
export async function pushRemoteHistory(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return null;
  return sendPersist('/history', 'PUT', { messages });
}

export async function clearRemoteHistory() {
  if (!backendLikelyUp()) return null;
  if (!(await ensureSession())) return null;
  return sendPersist('/history', 'DELETE', {});
}

/** @returns {Promise<object|null>} remote settings, or null (use local). */
export async function pullRemoteSettings() {
  const data = await getPersist('/settings');
  if (!data || !data.db || !data.settings) return null;
  return data.settings;
}

export async function pushRemoteSettings(settings) {
  if (!settings || typeof settings !== 'object') return null;
  return sendPersist('/settings', 'PUT', { settings });
}
