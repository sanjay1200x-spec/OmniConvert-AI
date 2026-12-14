// language: JavaScript (ESM), file: backend/src/middleware/session.js
// Stateless demo-session tokens: HMAC-SHA256 over "email.ts", 30-day window.
// This is DEMO auth, same honesty label as the frontend — there are no
// passwords anywhere in OmniConvert. The token exists to bind history and
// settings to one identity and to rate-limit per user, not to prove identity
// against a credential store.

import crypto from 'node:crypto';

const SECRET = () => process.env.OMNI_SESSION_SECRET || 'omnivoice-dev-secret';
const TTL_MS = 30 * 24 * 60 * 60 * 1000;

function sign(email, ts) {
  return crypto.createHmac('sha256', SECRET()).update(`${email}.${ts}`).digest('hex');
}

export function mintToken(email) {
  const ts = Date.now();
  const payload = Buffer.from(JSON.stringify({ email, ts }), 'utf8').toString('base64url');
  return `${payload}.${sign(email, ts)}`;
}

/** @returns {{email: string}|null} */
export function verifyToken(token) {
  if (typeof token !== 'string' || token.length > 2048) return null;
  const dot = token.lastIndexOf('.');
  if (dot < 1) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  let parsed;
  try {
    parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed.email !== 'string' || typeof parsed.ts !== 'number') return null;

  const expected = sign(parsed.email, parsed.ts);
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  if (Date.now() - parsed.ts > TTL_MS) return null;
  return { email: parsed.email };
}

export function requireSession(req, res, next) {
  const token = req.get('x-omni-session') || '';
  const session = verifyToken(token);
  if (!session) {
    res.status(401).json({ error: 'invalid-session', hint: 'POST /api/omni-voice/session first' });
    return;
  }
  req.session = session;
  next();
}
