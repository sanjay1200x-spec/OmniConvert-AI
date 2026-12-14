// language: JavaScript (ESM), file: backend/src/migrate.js
// Idempotent schema for OmniVoice persistence. Run: npm run migrate
// No-ops with a clear message when DATABASE_URL is not set.

import 'dotenv/config';
import { query, dbAvailable, closeDb } from './db.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS voice_conversations (
  id          BIGSERIAL PRIMARY KEY,
  email       TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One conversation row per identity: the API always reads/writes the newest
-- row for an email, so a duplicate (possible under concurrent first requests)
-- would orphan the older row's messages forever. UNIQUE makes ensureConversation's
-- create race fail loudly instead of silently splitting the history.
CREATE UNIQUE INDEX IF NOT EXISTS voice_conversations_email_uidx
  ON voice_conversations (email);

CREATE TABLE IF NOT EXISTS voice_messages (
  id              BIGSERIAL PRIMARY KEY,
  conversation_id BIGINT NOT NULL REFERENCES voice_conversations(id) ON DELETE CASCADE,
  role            TEXT NOT NULL CHECK (role IN ('user','assistant')),
  text            TEXT NOT NULL,
  intent          TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS voice_settings (
  email      TEXT PRIMARY KEY,
  settings   JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS voice_messages_conv_idx ON voice_messages (conversation_id, id);
`;

async function migrate() {
  if (!dbAvailable()) {
    console.log('DATABASE_URL not set — skipping migration (backend runs in localStorage-fallback mode).');
    return 0;
  }

  // split on semicolons only at statement boundaries — SCHEMA has none inside strings
  const statements = SCHEMA.split(';').map((s) => s.trim()).filter(Boolean);
  for (const sql of statements) {
    const res = await query(sql);
    if (!res) {
      console.error('Migration failed — check DATABASE_URL and that the database is reachable.');
      return 1;
    }
  }
  console.log(`Migration OK — ${statements.length} statements applied.`);
  return 0;
}

const code = await migrate();
await closeDb();
process.exit(code);
