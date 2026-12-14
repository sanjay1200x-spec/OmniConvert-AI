// language: JavaScript (ESM), file: backend/src/routes/persistence.js
// GET/PUT/DELETE /history and GET/PUT /settings — Postgres when DATABASE_URL
// is configured, honest {db:false} answers otherwise (client keeps localStorage).
// Snapshot model: PUT /history stores the latest N messages for the session
// identity, same shape the browser already persists.

import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireSession } from '../middleware/session.js';
import { query, dbAvailable } from '../db.js';

const router = Router();

const limiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ error: 'rate-limited' })
});

router.use(requireSession);
router.use(limiter);

const MAX_MESSAGES = 50;
const MAX_TEXT = 2000;

function sanitizeMessages(body) {
  if (!body || !Array.isArray(body.messages)) return null;
  const out = [];
  for (const m of body.messages.slice(-MAX_MESSAGES)) {
    if (!m || typeof m !== 'object') continue;
    const role = m.role === 'assistant' ? 'assistant' : 'user';
    const text = typeof m.text === 'string' ? m.text.trim().slice(0, MAX_TEXT) : '';
    if (!text) continue;
    const intent = typeof m.intent === 'string' && m.intent.length <= 60 ? m.intent : null;
    const at = Number.isFinite(m.at) ? new Date(m.at).toISOString() : new Date().toISOString();
    out.push({ role, text, intent, at });
  }
  return out.length ? out : null;
}

/** One conversation row per identity — find, else create. */
async function ensureConversation(email) {
  const found = await query(
    'SELECT id FROM voice_conversations WHERE email = $1 ORDER BY id DESC LIMIT 1',
    [email]
  );
  if (!found) return null;
  if (found.rows.length) return found.rows[0].id;

  const created = await query(
    'INSERT INTO voice_conversations (email) VALUES ($1) RETURNING id',
    [email]
  );
  return created ? created.rows[0].id : null;
}

/* ---- history ---- */

router.get('/history', async (req, res) => {
  if (!dbAvailable()) {
    res.json({ db: false, messages: [] });
    return;
  }
  const convId = await ensureConversation(req.session.email);
  if (!convId) {
    res.json({ db: false, messages: [] }); // DB down → client stays on localStorage
    return;
  }
  const rows = await query(
    'SELECT role, text, intent, created_at FROM voice_messages WHERE conversation_id = $1 ORDER BY id DESC LIMIT $2',
    [convId, MAX_MESSAGES]
  );
  if (!rows) {
    res.json({ db: false, messages: [] });
    return;
  }
  res.json({
    db: true,
    messages: rows.rows.reverse().map((r) => ({
      role: r.role,
      text: r.text,
      intent: r.intent || undefined,
      at: new Date(r.created_at).getTime()
    }))
  });
});

router.put('/history', async (req, res) => {
  const messages = sanitizeMessages(req.body);
  if (!messages) {
    res.status(400).json({ error: 'invalid-messages', hint: 'send { "messages": [{role,text,intent?,at?}] }' });
    return;
  }
  if (!dbAvailable()) {
    res.json({ db: false, saved: false });
    return;
  }

  const convId = await ensureConversation(req.session.email);
  if (!convId) {
    res.json({ db: false, saved: false });
    return;
  }

  // snapshot replace: wipe this conversation, insert the current window
  const wiped = await query('DELETE FROM voice_messages WHERE conversation_id = $1', [convId]);
  if (!wiped) {
    res.json({ db: false, saved: false });
    return;
  }
  for (const m of messages) {
    const inserted = await query(
      'INSERT INTO voice_messages (conversation_id, role, text, intent, created_at) VALUES ($1,$2,$3,$4,$5)',
      [convId, m.role, m.text, m.intent, m.at]
    );
    if (!inserted) {
      res.json({ db: false, saved: false });
      return;
    }
  }
  await query('UPDATE voice_conversations SET updated_at = now() WHERE id = $1', [convId]);
  res.json({ db: true, saved: true, count: messages.length });
});

router.delete('/history', async (req, res) => {
  if (!dbAvailable()) {
    res.json({ db: false, cleared: false });
    return;
  }
  const deleted = await query('DELETE FROM voice_conversations WHERE email = $1', [req.session.email]);
  if (!deleted) {
    res.json({ db: false, cleared: false });
    return;
  }
  res.json({ db: true, cleared: true });
});

/* ---- settings ---- */

const MAX_SETTINGS_JSON = 4096;

router.get('/settings', async (req, res) => {
  if (!dbAvailable()) {
    res.json({ db: false, settings: null });
    return;
  }
  const rows = await query('SELECT settings FROM voice_settings WHERE email = $1', [req.session.email]);
  if (!rows) {
    res.json({ db: false, settings: null });
    return;
  }
  res.json({ db: true, settings: rows.rows.length ? rows.rows[0].settings : null });
});

router.put('/settings', async (req, res) => {
  const settings = req.body && typeof req.body.settings === 'object' && !Array.isArray(req.body.settings)
    ? req.body.settings
    : null;
  if (!settings || JSON.stringify(settings).length > MAX_SETTINGS_JSON) {
    res.status(400).json({ error: 'invalid-settings' });
    return;
  }
  if (!dbAvailable()) {
    res.json({ db: false, saved: false });
    return;
  }
  const saved = await query(
    `INSERT INTO voice_settings (email, settings, updated_at)
     VALUES ($1, $2::jsonb, now())
     ON CONFLICT (email) DO UPDATE SET settings = EXCLUDED.settings, updated_at = now()`,
    [req.session.email, JSON.stringify(settings)]
  );
  if (!saved) {
    res.json({ db: false, saved: false });
    return;
  }
  res.json({ db: true, saved: true });
});

export default router;
