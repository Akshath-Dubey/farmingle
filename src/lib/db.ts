import pg from "pg";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import path from "node:path";
import { seed } from "./seed";

/**
 * PostgreSQL data layer.
 *
 * - Production (Vercel): a hosted Postgres such as Neon, via DATABASE_URL.
 * - Local dev and tests: PGlite (real Postgres compiled to WASM), so the app
 *   still runs with zero setup. Data lives in ./data/pglite.
 *
 * The schema is created and demo data seeded on first connection. A
 * transaction-scoped advisory lock stops concurrent cold starts racing.
 */

export type Param = string | number | boolean | null | number[];
export type Row = Record<string, unknown>;

export interface QueryResult {
  rows: Row[];
  rowCount: number;
}

export interface Db {
  query(sql: string, params?: Param[]): Promise<QueryResult>;
  /** Run fn in a transaction: commits on success, rolls back if it throws. Nested calls reuse the outer one. */
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
}

/** Postgres max for INTEGER columns; ids outside this range can never exist. */
export const MAX_INT = 2_147_483_647;

const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('consumer','farmer','admin')),
    phone         TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS farms (
    user_id   INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    farm_name TEXT NOT NULL,
    location  TEXT NOT NULL,
    bio       TEXT NOT NULL DEFAULT '',
    verified  INTEGER NOT NULL DEFAULT 0 CHECK (verified IN (0,1))
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    farmer_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    category    TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price_paise INTEGER NOT NULL CHECK (price_paise > 0),
    unit        TEXT NOT NULL,
    stock       INTEGER NOT NULL CHECK (stock >= 0),
    organic     INTEGER NOT NULL DEFAULT 0 CHECK (organic IN (0,1)),
    emoji       TEXT NOT NULL DEFAULT '🥬',
    active      INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_products_farmer ON products(farmer_id)`,
  `CREATE INDEX IF NOT EXISTS idx_products_category ON products(category)`,
  `CREATE TABLE IF NOT EXISTS orders (
    id                 INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    checkout_id        TEXT NOT NULL,
    consumer_id        INTEGER NOT NULL REFERENCES users(id),
    farmer_id          INTEGER NOT NULL REFERENCES users(id),
    status             TEXT NOT NULL DEFAULT 'pending',
    subtotal_paise     INTEGER NOT NULL,
    delivery_fee_paise INTEGER NOT NULL,
    total_paise        INTEGER NOT NULL,
    address            TEXT NOT NULL,
    phone              TEXT NOT NULL,
    notes              TEXT NOT NULL DEFAULT '',
    payment_method     TEXT NOT NULL DEFAULT 'cod',
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_orders_consumer ON orders(consumer_id)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_farmer ON orders(farmer_id)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_checkout ON orders(checkout_id)`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id     INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id   INTEGER NOT NULL REFERENCES products(id),
    product_name TEXT NOT NULL,
    unit         TEXT NOT NULL,
    emoji        TEXT NOT NULL,
    price_paise  INTEGER NOT NULL,
    quantity     INTEGER NOT NULL CHECK (quantity > 0)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id)`,
  `CREATE INDEX IF NOT EXISTS idx_items_product ON order_items(product_id)`,
  `CREATE TABLE IF NOT EXISTS reviews (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    consumer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment     TEXT NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (product_id, consumer_id)
  )`,
];

const SCHEMA_LOCK_KEY = 72_741_001;

/** Create tables (idempotent) and seed demo data into an empty database. */
export async function initDb(db: Db): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.query("SELECT pg_advisory_xact_lock($1)", [SCHEMA_LOCK_KEY]);
    for (const stmt of SCHEMA) await tx.query(stmt);
    const n = (await get<{ n: number }>(tx, "SELECT COUNT(*) AS n FROM users"))!.n;
    if (n === 0 && process.env.SKIP_SEED !== "1") await seed(tx);
  });
}

// ---------------------------------------------------------------------------
// Row normalisation: both drivers return the same shapes to the app.
// ---------------------------------------------------------------------------

// node-postgres returns BIGINT (COUNT/SUM) and NUMERIC (ROUND/AVG) as strings.
pg.types.setTypeParser(pg.types.builtins.INT8, (v) => Number(v));
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (v) => parseFloat(v));

/** Dates become ISO strings so rows serialise cleanly to client components. */
function normalize(row: Row): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) out[k] = v instanceof Date ? v.toISOString() : v;
  return out;
}

// ---------------------------------------------------------------------------
// Drivers
// ---------------------------------------------------------------------------

function poolDb(pool: pg.Pool): Db {
  return {
    async query(sql, params = []) {
      const r = await pool.query(sql, params);
      return { rows: r.rows.map(normalize), rowCount: r.rowCount ?? 0 };
    },
    async transaction(fn) {
      const client = await pool.connect();
      const tx: Db = {
        async query(sql, params = []) {
          const r = await client.query(sql, params);
          return { rows: r.rows.map(normalize), rowCount: r.rowCount ?? 0 };
        },
        transaction: (inner) => inner(tx),
      };
      try {
        await client.query("BEGIN");
        const result = await fn(tx);
        await client.query("COMMIT");
        return result;
      } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

function pgliteDb(conn: PGlite | Transaction, inTransaction = false): Db {
  const self: Db = {
    async query(sql, params = []) {
      const r = await conn.query<Row>(sql, params);
      return { rows: r.rows.map(normalize), rowCount: r.affectedRows ?? 0 };
    },
    transaction(fn) {
      if (inTransaction) return fn(self);
      return (conn as PGlite).transaction((tx) => fn(pgliteDb(tx, true)));
    },
  };
  return self;
}

/** An embedded Postgres. Pass a directory to persist, or omit for in-memory (tests). */
export async function createEmbeddedDb(dataDir?: string): Promise<Db> {
  const { PGlite, types } = await import("@electric-sql/pglite");
  const lite = await PGlite.create(dataDir, {
    parsers: { [types.NUMERIC]: (v: string) => parseFloat(v) },
  });
  return pgliteDb(lite);
}

function connectionString(): string | undefined {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || undefined;
}

async function connect(): Promise<Db> {
  const url = connectionString();
  if (url) {
    const pool = new pg.Pool({
      connectionString: url,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    });
    pool.on("error", (err) => console.error("[db] idle client error", err));
    return poolDb(pool);
  }
  if (process.env.VERCEL) {
    throw new Error(
      "DATABASE_URL is not set. Add a Postgres database (e.g. Neon from the Vercel Marketplace) and redeploy.",
    );
  }
  const dir = process.env.PGLITE_DIR ?? path.join(process.cwd(), "data", "pglite");
  return createEmbeddedDb(dir);
}

// One connection per server instance; survives Next.js dev hot reloads.
const globalForDb = globalThis as unknown as { __farmingleDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  if (!globalForDb.__farmingleDb) {
    globalForDb.__farmingleDb = connect()
      .then(async (db) => {
        await initDb(db);
        return db;
      })
      .catch((err) => {
        globalForDb.__farmingleDb = undefined; // allow a retry on the next request
        throw err;
      });
  }
  return globalForDb.__farmingleDb;
}

// ---------------------------------------------------------------------------
// Query helpers. Use $1, $2, ... placeholders.
// ---------------------------------------------------------------------------

export async function all<T>(db: Db, sql: string, ...params: Param[]): Promise<T[]> {
  return (await db.query(sql, params)).rows as T[];
}

export async function get<T>(db: Db, sql: string, ...params: Param[]): Promise<T | undefined> {
  return (await db.query(sql, params)).rows[0] as T | undefined;
}

export async function run(db: Db, sql: string, ...params: Param[]): Promise<QueryResult> {
  return db.query(sql, params);
}

export function transaction<T>(db: Db, fn: (tx: Db) => Promise<T>): Promise<T> {
  return db.transaction(fn);
}

/** True when err is a Postgres unique-constraint violation. */
export function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "23505";
}
