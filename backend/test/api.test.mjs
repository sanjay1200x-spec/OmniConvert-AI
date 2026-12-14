// language: JavaScript (ESM), file: backend/test/api.test.mjs
// Backend gate — run: npm test  (node --test test/)
// Spins the real Express app on an ephemeral port; no network, no key needed.

import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/server.js';
import { validateAIOutput, ALLOWED_INTENTS } from '../src/services/intentSchema.js';
import { mintToken, verifyToken } from '../src/middleware/session.js';

let base;
let session;

test.before(async () => {
  delete process.env.GEMINI_API_KEY; // deterministic: no-key path
  delete process.env.DATABASE_URL; // hermetic: never touch a real DB from tests
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
  server.unref(); // let the test process exit even if a keep-alive lingers
});

test('health endpoint reports no AI key', async () => {
  const res = await fetch(`${base}/api/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.ai, false);
});

test('session mint rejects bad emails, accepts good ones', async () => {
  const bad = await fetch(`${base}/api/omni-voice/session`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'nope' })
  });
  assert.equal(bad.status, 400);

  const good = await fetch(`${base}/api/omni-voice/session`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'Op@Example.com' })
  });
  assert.equal(good.status, 200);
  const body = await good.json();
  assert.ok(body.token && body.token.length > 20);
  session = body.token;

  const parsed = verifyToken(session);
  assert.ok(parsed);
  assert.equal(parsed.email, 'op@example.com');
});

test('token tampering fails verification', () => {
  const t = mintToken('a@b.co');
  assert.equal(verifyToken(t.slice(0, -2) + 'xx'), null);
  assert.equal(verifyToken('garbage'), null);
  assert.equal(verifyToken(null), null);
});

test('AI endpoints require a session', async () => {
  const res = await fetch(`${base}/api/omni-voice/interpret`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'open pdf tools' })
  });
  assert.equal(res.status, 401);
});

test('interpret without a key answers fallback:true (client uses local brain)', async () => {
  const res = await fetch(`${base}/api/omni-voice/interpret`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-omni-session': session },
    body: JSON.stringify({ text: 'open pdf tools', context: { activeRoute: '/' } })
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.fallback, true);
  assert.equal(body.error, 'no-ai-key');
});

test('interpret validates body: empty and oversized text rejected', async () => {
  const headers = { 'content-type': 'application/json', 'x-omni-session': session };
  const empty = await fetch(`${base}/api/omni-voice/interpret`, {
    method: 'POST', headers, body: JSON.stringify({ text: '   ' })
  });
  assert.equal(empty.status, 400);

  const big = await fetch(`${base}/api/omni-voice/interpret`, {
    method: 'POST', headers, body: JSON.stringify({ text: 'x'.repeat(3000) })
  });
  assert.equal(big.status, 400);
});

test('execute gate: allowlisted runs, unknown and invalid params blocked', async () => {
  const headers = { 'content-type': 'application/json', 'x-omni-session': session };

  const ok = await fetch(`${base}/api/omni-voice/execute`, {
    method: 'POST', headers,
    body: JSON.stringify({ intent: 'NAVIGATE_TO_PDF', parameters: {} })
  });
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).allowed, true);

  const evil = await fetch(`${base}/api/omni-voice/execute`, {
    method: 'POST', headers,
    body: JSON.stringify({ intent: 'EXEC_ARBITRARY_JS', parameters: { code: 'window.x=1' } })
  });
  assert.equal(evil.status, 400);
  assert.equal((await evil.json()).allowed, false);

  const badParam = await fetch(`${base}/api/omni-voice/execute`, {
    method: 'POST', headers,
    body: JSON.stringify({ intent: 'CONVERT_FILE', parameters: { targetFormat: 42 } })
  });
  assert.equal(badParam.status, 400);

  const missingParam = await fetch(`${base}/api/omni-voice/execute`, {
    method: 'POST', headers,
    body: JSON.stringify({ intent: 'SEARCH_FILES', parameters: {} })
  });
  assert.equal(missingParam.status, 400);
});

test('sensitive intent requires confirmation', async () => {
  const headers = { 'content-type': 'application/json', 'x-omni-session': session };
  const noConfirm = await fetch(`${base}/api/omni-voice/execute`, {
    method: 'POST', headers, body: JSON.stringify({ intent: 'CLEAR_CONVERSATION', parameters: {} })
  });
  assert.equal(noConfirm.status, 400);
  assert.equal((await noConfirm.json()).reason, 'confirmation-required');

  const confirmed = await fetch(`${base}/api/omni-voice/execute`, {
    method: 'POST', headers,
    body: JSON.stringify({ intent: 'CLEAR_CONVERSATION', parameters: {}, confirmed: true })
  });
  assert.equal(confirmed.status, 200);
  assert.equal((await confirmed.json()).allowed, true);
});

test('validateAIOutput: allowlist, types, confidence downgrade', () => {
  // garbage intent rejected
  assert.equal(validateAIOutput({ kind: 'execute', intent: 'DROP_TABLES', confidence: 0.99, parameters: {}, response: 'hi' }).ok, false);

  // bad param type rejected
  assert.equal(validateAIOutput({ kind: 'execute', intent: 'CONVERT_FILE', confidence: 0.99, parameters: { targetFormat: ['pdf'] }, response: 'hi' }).ok, false);

  // unknown param key rejected
  assert.equal(validateAIOutput({ kind: 'execute', intent: 'NAVIGATE_TO_PDF', confidence: 0.99, parameters: { route: '/etc' }, response: 'hi' }).ok, false);

  // low-confidence execute degrades to clarify
  const weak = validateAIOutput({ kind: 'execute', intent: 'NAVIGATE_TO_PDF', confidence: 0.4, parameters: {}, response: 'sure?' });
  assert.equal(weak.ok, true);
  assert.equal(weak.kind, 'clarify');

  // clean execute passes with clamped confidence
  const good = validateAIOutput({ kind: 'execute', intent: 'CONVERT_FILE', confidence: 1.4, parameters: { targetFormat: 'pdf' }, response: 'Opening.' });
  assert.equal(good.ok, true);
  assert.equal(good.kind, 'execute');
  assert.equal(good.confidence, 1);
  assert.equal(good.parameters.targetFormat, 'pdf');

  // unknown kind rejected
  assert.equal(validateAIOutput({ kind: 'execute-anything', intent: 'NONE', confidence: 1, parameters: {}, response: 'x' }).ok, false);

  // every allowlisted intent has a params schema object
  for (const [name, entry] of Object.entries(ALLOWED_INTENTS)) {
    assert.ok(entry.params && typeof entry.params === 'object', name);
  }
});

/* ---- persistence routes (module 7) — DATABASE_URL unset → db:false path ---- */

test('persistence requires a session', async () => {
  const res = await fetch(`${base}/api/omni-voice/history`);
  assert.equal(res.status, 401);
  const s = await fetch(`${base}/api/omni-voice/settings`);
  assert.equal(s.status, 401);
});

test('history endpoints answer db:false without a database', async () => {
  const headers = { 'content-type': 'application/json', 'x-omni-session': session };

  const get = await fetch(`${base}/api/omni-voice/history`, { headers });
  assert.equal(get.status, 200);
  assert.deepEqual(await get.json(), { db: false, messages: [] });

  const put = await fetch(`${base}/api/omni-voice/history`, {
    method: 'PUT', headers,
    body: JSON.stringify({ messages: [{ role: 'user', text: 'open pdf tools' }] })
  });
  assert.equal(put.status, 200);
  assert.equal((await put.json()).saved, false);

  const del = await fetch(`${base}/api/omni-voice/history`, { method: 'DELETE', headers });
  assert.equal(del.status, 200);
  assert.equal((await del.json()).cleared, false);
});

test('history PUT rejects malformed payloads', async () => {
  const headers = { 'content-type': 'application/json', 'x-omni-session': session };

  const notArray = await fetch(`${base}/api/omni-voice/history`, {
    method: 'PUT', headers, body: JSON.stringify({ messages: 'drop table' })
  });
  assert.equal(notArray.status, 400);

  // entries without text are stripped → empty result is a 400, not a silent save
  const allEmpty = await fetch(`${base}/api/omni-voice/history`, {
    method: 'PUT', headers, body: JSON.stringify({ messages: [{ role: 'user', text: '   ' }] })
  });
  assert.equal(allEmpty.status, 400);

  // oversized role/text are sanitized, not stored raw
  const big = await fetch(`${base}/api/omni-voice/history`, {
    method: 'PUT', headers,
    body: JSON.stringify({ messages: [{ role: 'root', text: 'x'.repeat(5000) }] })
  });
  assert.equal(big.status, 200); // accepted, but text is capped server-side
});

test('history PUT survives out-of-range timestamps (regression: RangeError killed the process)', async () => {
  const headers = { 'content-type': 'application/json', 'x-omni-session': session };
  // 1e20 is finite but outside Date's ±8.64e15 ms range — pre-fix this threw
  // RangeError in toISOString() inside an async handler and killed the server.
  const res = await fetch(`${base}/api/omni-voice/history`, {
    method: 'PUT', headers,
    body: JSON.stringify({ messages: [{ role: 'user', text: 'hi', at: 1e20 }] })
  });
  assert.equal(res.status, 200); // sanitized to "now", answered normally
  // server must still be alive afterwards
  const health = await fetch(`${base}/api/health`);
  assert.equal(health.status, 200);
});

test('future-dated tokens are rejected (regression: signed ts in the future never expired)', async () => {
  const crypto = await import('node:crypto');
  const secret = 'test-secret-for-unit-checks-0123456789';
  const prev = process.env.OMNI_SESSION_SECRET;
  process.env.OMNI_SESSION_SECRET = secret; // SECRET() reads env per call
  try {
    const email = 'future@op.test';
    const craft = (ts) => {
      const payload = Buffer.from(JSON.stringify({ email, ts }), 'utf8').toString('base64url');
      const sig = crypto.createHmac('sha256', secret).update(`${email}.${ts}`).digest('hex');
      return `${payload}.${sig}`;
    };

    // correctly signed, 100 years in the future → must be rejected
    assert.equal(verifyToken(craft(Date.now() + 100 * 365 * 24 * 3600 * 1000)), null);

    // control: correctly signed with ts = now → accepted (window intact)
    assert.deepEqual(verifyToken(craft(Date.now())), { email });
  } finally {
    if (prev === undefined) delete process.env.OMNI_SESSION_SECRET;
    else process.env.OMNI_SESSION_SECRET = prev;
  }
});

test('settings endpoints answer db:false and validate bodies', async () => {
  const headers = { 'content-type': 'application/json', 'x-omni-session': session };

  const get = await fetch(`${base}/api/omni-voice/settings`, { headers });
  assert.equal(get.status, 200);
  assert.deepEqual(await get.json(), { db: false, settings: null });

  const bad = await fetch(`${base}/api/omni-voice/settings`, {
    method: 'PUT', headers, body: JSON.stringify({ settings: 'loud' })
  });
  assert.equal(bad.status, 400);

  const huge = await fetch(`${base}/api/omni-voice/settings`, {
    method: 'PUT', headers, body: JSON.stringify({ settings: { blob: 'x'.repeat(5000) } })
  });
  assert.equal(huge.status, 400);

  const ok = await fetch(`${base}/api/omni-voice/settings`, {
    method: 'PUT', headers, body: JSON.stringify({ settings: { rate: 1.1, language: 'en-US' } })
  });
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).saved, false); // no DB → client keeps localStorage
});

test('health reports db flag', async () => {
  const body = await (await fetch(`${base}/api/health`)).json();
  assert.equal(body.db, false);
});
