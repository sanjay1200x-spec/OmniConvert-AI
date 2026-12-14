// language: JavaScript (ESM), file: backend/src/server.js, target: Node 18+
// OmniVoice AI backend — Express app. Run: npm run dev (node --watch) / npm start.
// Exported as `app` for tests; listens only when executed directly.

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { pathToFileURL } from 'node:url';
import omniVoiceRouter from './routes/omniVoice.js';
import persistenceRouter from './routes/persistence.js';
import { aiAvailable } from './services/gemini.js';
import { dbAvailable } from './db.js';

export const app = express();

const origins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.disable('x-powered-by');
// History snapshots are the biggest legal body: 50 messages × 2000 chars
// ≈ 100 KB + JSON overhead — the old 16 KB ceiling silently 413'd every real
// conversation (client mapped that to "not saved"). 256 KB covers the max
// with room; settings/commands are tiny by comparison.
app.use(express.json({ limit: '256kb' }));
app.use(
  cors({
    origin(origin, cb) {
      // no Origin header = same-origin or curl — allow; otherwise must match
      if (!origin || origins.includes(origin) || origins.includes('*')) cb(null, true);
      else cb(null, false);
    }
  })
);

/* one line per request: method, path, status, ms */
app.use((req, res, next) => {
  const started = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms`);
  });
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, ai: aiAvailable(), db: dbAvailable(), service: 'omnivoice-backend' });
});

app.use('/api/omni-voice', omniVoiceRouter);
app.use('/api/omni-voice', persistenceRouter);

app.use((req, res) => {
  res.status(404).json({ error: 'not-found', path: req.originalUrl });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  // express.json parse errors land here — answer with JSON, never a stack
  if (err?.type === 'entity.too.large') {
    res.status(413).json({ error: 'body-too-large' });
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'invalid-json' });
    return;
  }
  console.error('unhandled error:', err);
  res.status(500).json({ error: 'server-error' });
});

const PORT = Number(process.env.PORT) || 3001;

const isMain = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  app.listen(PORT, () => {
    console.log(`OmniVoice backend on http://localhost:${PORT}  (ai: ${aiAvailable() ? 'gemini' : 'local-fallback'})`);
  });
}
