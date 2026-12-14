// language: JavaScript (ESM), file: backend/src/db.js
// Optional Postgres layer. DATABASE_URL absent → dbAvailable() is false and
// every route answers {db:false} so the client keeps using localStorage.
// Gotcha: pg's Pool lazily connects — a bad URL only surfaces on first query,
// so every call here converts connection errors into a graceful null.

import pg from 'pg';

const { Pool } = pg;

let pool = null;
let failed = false;

function getPool() {
  if (failed) return null;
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

export function dbAvailable() {
  return Boolean(process.env.DATABASE_URL);
}

/** Run a query; returns {rows} or null on any connection/SQL failure. */
export async function query(text, params = []) {
  const p = getPool();
  if (!p) return null;
  try {
    return await p.query(text, params);
  } catch (err) {
    failed = true; // stop hammering a dead DB — client falls back silently
    console.error('pg query failed:', err.message);
    return null;
  }
}

export async function closeDb() {
  if (pool) {
    await pool.end().catch(() => {});
    pool = null;
  }
}
