// language: JavaScript (ESM), file: backend/src/routes/omniVoice.js
// POST /session, /interpret, /chat, /execute — all AI output validated against
// the allowlist; rate-limited; session-gated after minting.

import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { mintToken, requireSession } from '../middleware/session.js';
import { readEmail, readCommandText, readContext, readExecuteBody } from '../middleware/validate.js';
import { validateAIOutput, ALLOWED_INTENTS } from '../services/intentSchema.js';
import { aiAvailable, interpretWithGemini, chatWithGemini } from '../services/gemini.js';

const router = Router();

const perMinute = Math.max(1, Number(process.env.OMNI_VOICE_RATE_LIMIT) || 30);
const limiter = rateLimit({
  windowMs: 60_000,
  limit: perMinute,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({ error: 'rate-limited', retryAfterSeconds: 60 });
  }
});

/* ---- mint a demo session (rate-limited, no auth yet) ---- */
const sessionLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: 'rate-limited' })
});

router.post('/session', sessionLimiter, (req, res) => {
  const email = readEmail(req.body);
  if (!email) {
    res.status(400).json({ error: 'invalid-email', hint: 'send { "email": "you@example.com" }' });
    return;
  }
  res.json({ token: mintToken(email), expiresInDays: 30, demo: true });
});

router.use(requireSession);

/* ---- structured intent interpretation (Gemini) ---- */
router.post('/interpret', limiter, async (req, res) => {
  const text = readCommandText(req.body);
  if (!text) {
    res.status(400).json({ error: 'invalid-text', hint: 'send { "text": "open pdf tools", "context": {} }' });
    return;
  }
  if (!aiAvailable()) {
    // Not an error the client should treat as failure — it means "use your
    // local engine". The frontend maps this to its offline brain.
    res.status(400).json({ error: 'no-ai-key', fallback: true });
    return;
  }

  const context = readContext(req.body);
  try {
    const raw = await interpretWithGemini(text, context);
    const checked = validateAIOutput(raw);
    if (!checked.ok) {
      // model misbehaved — answer honestly instead of executing garbage
      res.json({ mode: 'gemini', blocked: true, reason: checked.reason });
      return;
    }
    res.json({ mode: 'gemini', ...checked, source: 'gemini' });
  } catch (e) {
    const status = e?.status === 429 || e?.status === 400 ? 503 : 502;
    // full error stays in the server log; the client gets only our own
    // classification (never raw upstream/parse text)
    console.error('interpret failed:', e?.message || e);
    res.status(status).json({ error: 'ai-unavailable', fallback: true, detail: 'ai-request-failed' });
  }
});

/* ---- freeform conversational reply ---- */
router.post('/chat', limiter, async (req, res) => {
  const text = readCommandText(req.body);
  if (!text) {
    res.status(400).json({ error: 'invalid-text' });
    return;
  }
  if (!aiAvailable()) {
    res.status(400).json({ error: 'no-ai-key', fallback: true });
    return;
  }
  const context = readContext(req.body);
  try {
    const reply = await chatWithGemini(text, context);
    if (!reply) {
      res.json({ fallback: true, error: 'ai-empty' });
      return;
    }
    res.json({ mode: 'gemini', reply });
  } catch {
    res.status(503).json({ error: 'ai-unavailable', fallback: true });
  }
});

/* ---- server-side allowlist gate for AI-sourced executions ---- */
router.post('/execute', limiter, (req, res) => {
  const body = readExecuteBody(req.body);
  if (!body) {
    res.status(400).json({ error: 'invalid-body' });
    return;
  }
  const entry = ALLOWED_INTENTS[body.intent];
  if (!entry) {
    res.status(400).json({ allowed: false, reason: 'intent-not-allowlisted' });
    return;
  }
  const checked = validateAIOutput({
    kind: 'execute',
    intent: body.intent,
    confidence: 1,
    parameters: body.parameters,
    response: 'ok'
  });
  if (!checked.ok) {
    res.status(400).json({ allowed: false, reason: checked.reason });
    return;
  }
  if (entry.sensitive && !body.confirmed) {
    res.status(400).json({ allowed: false, reason: 'confirmation-required' });
    return;
  }
  res.json({ allowed: true, intent: checked.intent, parameters: checked.parameters });
});

export default router;
