// language: JavaScript (ESM), file: backend/src/middleware/validate.js
// Hand-rolled body validation — no schema dependency, every limit explicit.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const KNOWN_CONTEXT_KEYS = new Set(['lastIntent', 'lastParams', 'awaiting', 'activeRoute', 'history']);

export function readEmail(body) {
  if (!body || typeof body !== 'object') return null;
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email || email.length > 200 || !EMAIL_RE.test(email)) return null;
  return email;
}

export function readCommandText(body) {
  if (!body || typeof body !== 'object') return null;
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text || text.length > 2000) return null;
  return text;
}

/** Sanitize the conversation context the frontend sends with each command. */
export function readContext(body) {
  const out = {};
  if (!body || typeof body !== 'object' || !body.context) return out;
  const ctx = body.context;
  if (typeof ctx !== 'object' || Array.isArray(ctx)) return out;

  if (typeof ctx.lastIntent === 'string' && ctx.lastIntent.length <= 60) out.lastIntent = ctx.lastIntent;
  if (ctx.lastParams && typeof ctx.lastParams === 'object' && !Array.isArray(ctx.lastParams)) {
    out.lastParams = ctx.lastParams;
  }
  if (ctx.awaiting && typeof ctx.awaiting === 'object' && !Array.isArray(ctx.awaiting)) {
    out.awaiting = ctx.awaiting;
  }
  if (typeof ctx.activeRoute === 'string') out.activeRoute = ctx.activeRoute.slice(0, 100);

  if (Array.isArray(ctx.history)) {
    out.history = ctx.history.slice(-8).map((m) => ({
      role: m && m.role === 'assistant' ? 'assistant' : 'user',
      text: String((m && m.text) || '').slice(0, 500)
    }));
  }

  // strip anything unexpected — the AI never receives arbitrary keys
  return Object.fromEntries(Object.entries(out).filter(([k]) => KNOWN_CONTEXT_KEYS.has(k)));
}

export function readExecuteBody(body) {
  if (!body || typeof body !== 'object') return null;
  const intent = typeof body.intent === 'string' ? body.intent : '';
  if (!intent || intent.length > 60) return null;
  const parameters = body.parameters && typeof body.parameters === 'object' && !Array.isArray(body.parameters)
    ? body.parameters
    : {};
  return { intent, parameters, confirmed: body.confirmed === true };
}
