// language: JavaScript (ESM), file: backend/src/db.js
// Optional Postgres layer. DATABASE_URL absent → dbAvailable() is false and
// every route answers {db:false} so the client keeps using localStorage.
// Gotcha: pg's Pool lazily connects — a bad URL only surfaces on first query,
// so every call here converts connection errors into a graceful null.

import pg from 'pg';

const { Pool } = pg;

let pool = null;
let failed = false;
let failCount = 0;
let nextRetryAt = 0;
// One poisoned connection used to latch the DB layer off for the whole process
// lifetime. Instead: skip 3 attempts after a failure, then retry (a transient
// outage heals itself; a dead DB just re-fails quietly every 30 s).
const RETRY_AFTER_MS = 30_000;

function getPool() {
  if (failed) {
    if (Date.now() < nextRetryAt) return null;
    failed = false; // probationary retry — a real failure re-sets this below
  }
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!pool) {
    pool = new Pool({
      connectionString: url,
      max: 4,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 4000
    });
    pool.on('error', (err) => {
      console.error('pg pool error:', err.message);
    });
  }
  return pool;
}

function noteFailure(err) {
  failCount += 1;
  // connection-level errors poison the pool: drop it so the next attempt
  // opens a fresh connection instead of reusing the dead one
  if (err && (err.code || '').startsWith('08')) {
    if (pool) pool.end().catch(() => {});
    pool = null;
  }
  if (failCount >= 3) {
    failed = true;
    nextRetryAt = Date.now() + RETRY_AFTER_MS;
    failCount = 0;
  }
}

function noteSuccess() {
  failCount = 0;
  failed = false;
}

export function dbAvailable() {
  return Boolean(process.env.DATABASE_URL);
}

/** Run a query; returns {rows} or null on any connection/SQL failure. */
export async function query(text, params = []) {
  const p = getPool();
  if (!p) return null;
  try {
    const res = await p.query(text, params);
    noteSuccess();
    return res;
  } catch (err) {
    noteFailure(err);
    console.error('pg query failed:', err.message);
    return null;
  }
}

/**
 * Run `fn(client)` inside BEGIN/COMMIT. Returns fn's value, or null if the
 * transaction could not complete (connection loss, SQL error) — in which case
 * ROLLBACK has already restored the pre-call state. Use for multi-statement
 * writes that must not half-apply (e.g. delete-then-insert history snapshots).
 */
export async function withTransaction(fn) {
  const p = getPool();
  if (!p) return null;
  const client = await p.connect().catch((err) => {
    noteFailure(err);
    console.error('pg connect error:', err.message);
    return null;
  });
  if (!client) return null;
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    noteSuccess();
    return out;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    noteFailure(err);
    console.error('pg transaction error:', err.message);
    return null;
  } finally {
    client.release();
  }
}

export async function closeDb() {
  if (pool) {
    await pool.end().catch(() => {});
    pool = null;
  }
  failed = false;
  failCount = 0;
  nextRetryAt = 0;
}
